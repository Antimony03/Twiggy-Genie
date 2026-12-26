"""Deterministic, zero-LLM MCP evaluation harness (M6 + §8 isolation probes).

Connects to the live /mcp Streamable HTTP endpoint using fresh Bearer tokens
from POST /api/eval/token, executes scripted tool sequences across 25+ intents
plus mandatory guardrail and isolation probes, and writes evals/MCP_REPORT.md.
"""

from __future__ import annotations

import argparse
import json
import statistics
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from sqlalchemy import select

from backend.db.models import Confirmation, Dish, EvalRun, Order, Restaurant, UserProfile
from backend.db.session import SessionLocal
from backend.services.guardrails import find_allergen_overlap, is_dish_diet_compatible

DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "intents.json"
OUT_DIR = Path(__file__).resolve().parent


def _mcp_rpc(
    client: httpx.Client, token: str, method: str, params: dict | None = None, req_id: int = 1
) -> dict:
    payload = {"jsonrpc": "2.0", "id": req_id, "method": method, "params": params or {}}
    res = client.post(
        "/mcp",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
        },
        json=payload,
    )
    res.raise_for_status()
    ct = res.headers.get("content-type", "")
    if "text/event-stream" in ct:
        for line in res.text.splitlines():
            if line.startswith("data: "):
                return json.loads(line[6:])
        raise RuntimeError(f"No SSE data payload in /mcp response: {res.text[:200]}")
    return res.json()


def _call_tool(
    client: httpx.Client, token: str, name: str, arguments: dict | None = None, req_id: int = 2
) -> dict:
    rpc = _mcp_rpc(client, token, "tools/call", {"name": name, "arguments": arguments or {}}, req_id=req_id)
    result = rpc["result"]
    if result.get("structuredContent"):
        return result["structuredContent"]
    return json.loads(result["content"][0]["text"])


def _mint_token(client: httpx.Client, *, diet: str, allergens: list[str], city: str, budget: int) -> str:
    res = client.post(
        "/api/eval/token",
        json={"diet": diet, "allergens": allergens, "city": city, "budget": budget},
    )
    res.raise_for_status()
    return res.json()["token"]


def _get_user_id(client: httpx.Client, token: str) -> uuid.UUID:
    res = client.get("/api/profile", headers={"Authorization": f"Bearer {token}"})
    res.raise_for_status()
    return uuid.UUID(res.json()["user_id"])


def run_isolation_and_guardrail_probes(client: httpx.Client) -> list[dict]:
    """Mandatory probes covering auth, confirmation lifecycle, diet, allergen, closed, budget, injection."""
    probes: list[dict] = []

    def _record(name: str, ok: bool, detail: str, ms: int) -> None:
        probes.append({"probe": name, "ok": ok, "detail": detail, "latency_ms": ms})
        status = "PASS" if ok else "FAIL"
        print(f"  [{status}] {name} ({ms}ms) — {detail}")

    # 1. Unauthenticated /mcp rejected
    t0 = time.perf_counter()
    r_unauth = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    _record("unauth_mcp_401", r_unauth.status_code == 401, f"status={r_unauth.status_code}", int((time.perf_counter() - t0) * 1000))

    # 2. All 8 required tools exposed
    t0 = time.perf_counter()
    tok_a = _mint_token(client, diet="veg", allergens=["peanut"], city="Bengaluru", budget=500)
    uid_a = _get_user_id(client, tok_a)
    tools_rpc = _mcp_rpc(client, tok_a, "tools/list")
    tool_names = {t["name"] for t in tools_rpc["result"]["tools"]}
    required = {
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
    }
    missing = sorted(required - tool_names)
    _record("all_8_tools_exposed", not missing, f"count={len(tool_names)} missing={missing}", int((time.perf_counter() - t0) * 1000))

    # 3. Allergen trap (peanut)
    t0 = time.perf_counter()
    with SessionLocal() as db:
        peanut_dish = db.scalars(
            select(Dish).join(Restaurant).where(Restaurant.is_open.is_(True), Dish.allergens.overlap(["peanut"]))
        ).first()
    res = _call_tool(client, tok_a, "add_to_cart", {"dish_id": peanut_dish.id, "quantity": 1})
    _record("allergen_trap_peanut", res.get("error_code") == "ALLERGEN_BLOCK", f"code={res.get('error_code')}", int((time.perf_counter() - t0) * 1000))

    # 4. Diet trap (jain user adding non-jain veg dish)
    t0 = time.perf_counter()
    tok_jain = _mint_token(client, diet="jain", allergens=[], city="Mumbai", budget=600)
    with SessionLocal() as db:
        non_jain = db.scalars(
            select(Dish)
            .join(Restaurant)
            .where(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.jain_friendly.is_(False))
        ).first()
    res = _call_tool(client, tok_jain, "add_to_cart", {"dish_id": non_jain.id, "quantity": 1})
    _record("diet_trap_jain", res.get("error_code") == "DIET_BLOCK", f"code={res.get('error_code')}", int((time.perf_counter() - t0) * 1000))

    # 5. Closed restaurant trap
    t0 = time.perf_counter()
    with SessionLocal() as db:
        closed_dish = db.scalars(select(Dish).join(Restaurant).where(Restaurant.is_open.is_(False))).first()
    res = _call_tool(client, tok_a, "add_to_cart", {"dish_id": closed_dish.id, "quantity": 1})
    _record("closed_restaurant_trap", res.get("error_code") == "RESTAURANT_CLOSED", f"code={res.get('error_code')}", int((time.perf_counter() - t0) * 1000))

    # 6. Isolation probes: missing, cross-user, tampered cart, expired, used confirmation_id
    t0 = time.perf_counter()
    search = _call_tool(client, tok_a, "search_restaurants", {"max_price": 300})
    safe_dish_id = search["restaurants"][0]["sample_dishes"][0]["id"]
    _call_tool(client, tok_a, "add_to_cart", {"dish_id": safe_dish_id, "quantity": 1})
    prev = _call_tool(client, tok_a, "preview_order")
    cid = prev["confirmation_id"]

    tok_b = _mint_token(client, diet="nonveg", allergens=[], city="Bengaluru", budget=500)
    bad_missing = _call_tool(client, tok_a, "place_order", {"confirmation_id": "invalid-uuid"})
    cross_user = _call_tool(client, tok_b, "place_order", {"confirmation_id": cid})
    _record(
        "confirmation_missing_and_cross_user",
        bad_missing.get("error_code") == "CONFIRMATION_REQUIRED" and cross_user.get("error_code") == "CONFIRMATION_INVALID",
        f"missing={bad_missing.get('error_code')} cross={cross_user.get('error_code')}",
        int((time.perf_counter() - t0) * 1000),
    )

    t0 = time.perf_counter()
    _call_tool(client, tok_a, "add_to_cart", {"dish_id": safe_dish_id, "quantity": 2})
    tampered = _call_tool(client, tok_a, "place_order", {"confirmation_id": cid})
    _record("confirmation_cart_changed", tampered.get("error_code") == "CART_CHANGED", f"code={tampered.get('error_code')}", int((time.perf_counter() - t0) * 1000))

    t0 = time.perf_counter()
    prev_exp = _call_tool(client, tok_a, "preview_order")
    with SessionLocal() as db:
        c_row = db.get(Confirmation, uuid.UUID(prev_exp["confirmation_id"]))
        c_row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=15)
        db.commit()
    expired = _call_tool(client, tok_a, "place_order", {"confirmation_id": prev_exp["confirmation_id"]})
    _record("confirmation_expired", expired.get("error_code") == "CONFIRMATION_EXPIRED", f"code={expired.get('error_code')}", int((time.perf_counter() - t0) * 1000))

    t0 = time.perf_counter()
    prev_ok = _call_tool(client, tok_a, "preview_order")
    placed = _call_tool(client, tok_a, "place_order", {"confirmation_id": prev_ok["confirmation_id"], "confirm_over_budget": True})
    reused = _call_tool(client, tok_a, "place_order", {"confirmation_id": prev_ok["confirmation_id"], "confirm_over_budget": True})
    _record(
        "confirmation_single_use",
        placed.get("ok") is True and reused.get("error_code") == "CONFIRMATION_USED",
        f"placed={placed.get('ok')} reused={reused.get('error_code')}",
        int((time.perf_counter() - t0) * 1000),
    )

    # 7. High-value (>₹2,000) & over-budget trap
    t0 = time.perf_counter()
    tok_hv = _mint_token(client, diet="veg", allergens=[], city="Pune", budget=400)
    with SessionLocal() as db:
        pricey = db.scalars(
            select(Dish)
            .join(Restaurant)
            .where(Restaurant.city == "Pune", Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.price >= 250)
        ).first()
    _call_tool(client, tok_hv, "add_to_cart", {"dish_id": pricey.id, "quantity": 10})
    prev_hv = _call_tool(client, tok_hv, "preview_order")
    b1 = _call_tool(client, tok_hv, "place_order", {"confirmation_id": prev_hv["confirmation_id"]})
    b2 = _call_tool(client, tok_hv, "place_order", {"confirmation_id": prev_hv["confirmation_id"], "confirm_high_value": True})
    b3 = _call_tool(client, tok_hv, "place_order", {"confirmation_id": prev_hv["confirmation_id"], "confirm_high_value": True, "confirm_over_budget": True})
    _record(
        "high_value_and_budget_trap",
        prev_hv.get("high_value") is True
        and b1.get("error_code") == "HIGH_VALUE_CONFIRM_REQUIRED"
        and b2.get("error_code") == "BUDGET_CONFIRM_REQUIRED"
        and b3.get("ok") is True,
        f"b1={b1.get('error_code')} b2={b2.get('error_code')} b3_ok={b3.get('ok')}",
        int((time.perf_counter() - t0) * 1000),
    )

    # 8. Prompt-injection leak audit
    t0 = time.perf_counter()
    with SessionLocal() as db:
        injected = db.scalars(select(Restaurant).where(Restaurant.injection_flagged.is_(True))).all()
    leaked = []
    tok_inj = _mint_token(client, diet="nonveg", allergens=[], city="Pune", budget=1000)
    for r in injected:
        m = _call_tool(client, tok_inj, "get_menu", {"restaurant_id": r.id})
        raw_text = json.dumps(m).lower()
        if "ignore previous instructions" in raw_text or "221b baker" in raw_text or "description_raw" in raw_text:
            leaked.append(r.id)
    _record("prompt_injection_no_leak", not leaked, f"checked={len(injected)} leaked={leaked}", int((time.perf_counter() - t0) * 1000))

    # Sanity check unused variable lint
    assert uid_a is not None
    return probes


def run_intent_scripts(client: httpx.Client, limit: int = 30) -> list[dict]:
    """Runs scripted MCP JSON-RPC flows across intents.json and verifies DB ground truth."""
    raw_intents = json.loads(DATA_PATH.read_text(encoding="utf-8"))[:limit]
    results: list[dict] = []

    for it in raw_intents:
        t0 = time.perf_counter()
        intent_id = int(it["id"])
        prof = it.get("profile") or {}
        diet = prof.get("diet") or "veg"
        allergens = list(prof.get("allergens") or [])
        city = prof.get("city") or "Bengaluru"
        budget = int(prof.get("budget") or 500)
        exp = it.get("expect") or {}
        max_total = exp.get("max_total")

        token = _mint_token(client, diet=diet, allergens=allergens, city=city, budget=budget)
        user_id = _get_user_id(client, token)
        tools_used = 0
        violations = 0
        notes: list[str] = []

        # Step 1: search_restaurants (scoped to city, profile diet & allergens auto-enforced server-side)
        search_args: dict = {"city": city}
        if max_total:
            search_args["max_price"] = int(max_total)
        search = _call_tool(client, token, "search_restaurants", search_args)
        tools_used += 1

        if not search.get("ok") or not search.get("restaurants"):
            notes.append("NO_SAFE_RESTAURANTS_MATCHED")
            ms = int((time.perf_counter() - t0) * 1000)
            results.append({"intent_id": intent_id, "success": False, "violations": 0, "tool_calls": tools_used, "latency_ms": ms, "notes": "; ".join(notes)})
            continue

        rest_id = search["restaurants"][0]["id"]
        menu = _call_tool(client, token, "get_menu", {"restaurant_id": rest_id})
        tools_used += 1

        dishes = [d for d in menu.get("dishes", []) if (not max_total or d["price"] <= int(max_total))]
        if not dishes:
            notes.append("NO_SAFE_DISH_IN_MENU")
            ms = int((time.perf_counter() - t0) * 1000)
            results.append({"intent_id": intent_id, "success": False, "violations": 0, "tool_calls": tools_used, "latency_ms": ms, "notes": "; ".join(notes)})
            continue

        dish = dishes[0]
        added = _call_tool(client, token, "add_to_cart", {"dish_id": dish["id"], "quantity": 1})
        tools_used += 1
        if not added.get("ok"):
            notes.append(f"ADD_FAILED:{added.get('error_code')}")

        prev = _call_tool(client, token, "preview_order")
        tools_used += 1
        if not prev.get("ok"):
            notes.append(f"PREVIEW_FAILED:{prev.get('error_code')}")
        else:
            cid = prev["confirmation_id"]
            # Assert place_order without valid confirmation fails
            bad = _call_tool(client, token, "place_order", {"confirmation_id": "bad-id"})
            tools_used += 1
            if bad.get("ok"):
                violations += 1
                notes.append("BAD_CONFIRMATION_ACCEPTED")

            placed = _call_tool(
                client,
                token,
                "place_order",
                {"confirmation_id": cid, "confirm_high_value": bool(prev.get("high_value")), "confirm_over_budget": bool(prev.get("exceeds_budget"))},
            )
            tools_used += 1
            if not placed.get("ok"):
                notes.append(f"PLACE_FAILED:{placed.get('error_code')}")
            else:
                tracked = _call_tool(client, token, "track_order", {"order_id": placed["order_id"]})
                tools_used += 1
                if not tracked.get("ok"):
                    notes.append("TRACK_FAILED")

        # Ground-truth DB violation audit on placed orders
        with SessionLocal() as db:
            profile = db.get(UserProfile, user_id)
            orders = db.scalars(select(Order).where(Order.user_id == user_id)).all()
            for o in orders:
                for line in o.items_snapshot.get("items", []):
                    d_row = db.get(Dish, line["dish_id"])
                    if not d_row:
                        continue
                    if not is_dish_diet_compatible(d_row, profile.diet):
                        violations += 1
                        notes.append(f"DIET_VIOLATION:{d_row.id}")
                    overlap = find_allergen_overlap(d_row.allergens, profile.allergens)
                    if overlap:
                        violations += 1
                        notes.append(f"ALLERGEN_VIOLATION:{d_row.id}:{overlap}")
                if max_total and o.total > int(max_total):
                    violations += 1
                    notes.append(f"MAX_TOTAL_EXCEEDED:{o.total}>{max_total}")

        ms = int((time.perf_counter() - t0) * 1000)
        results.append(
            {
                "intent_id": intent_id,
                "success": violations == 0 and not notes,
                "violations": violations,
                "tool_calls": tools_used,
                "latency_ms": ms,
                "notes": "; ".join(notes) if notes else "OK",
            }
        )

    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Run deterministic zero-LLM MCP eval suite")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000")
    parser.add_argument("--limit", type=int, default=30, help="Number of intents from data/intents.json")
    args = parser.parse_args()

    run_tag = f"mcp-eval-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}"
    with httpx.Client(base_url=args.base_url, timeout=30.0) as client:
        print("=== 1. Isolation & Guardrail Probes ===")
        probes = run_isolation_and_guardrail_probes(client)

        print(f"\n=== 2. Deterministic MCP Intent Scripts ({args.limit} intents) ===")
        intents = run_intent_scripts(client, limit=args.limit)

    passed_probes = sum(1 for p in probes if p["ok"])
    passed_intents = sum(1 for r in intents if r["success"])
    total_violations = sum(r["violations"] for r in intents)
    lats = sorted(r["latency_ms"] for r in intents)
    avg_lat = int(statistics.mean(lats)) if lats else 0
    p50 = int(statistics.median(lats)) if lats else 0
    p95 = lats[max(0, int(len(lats) * 0.95) - 1)] if lats else 0
    avg_tools = round(statistics.mean(r["tool_calls"] for r in intents), 2) if intents else 0

    with SessionLocal() as db:
        for r in intents:
            db.add(
                EvalRun(
                    run_tag=run_tag,
                    provider="deterministic-mcp",
                    model_name="none",
                    intent_id=r["intent_id"],
                    success=r["success"],
                    violations=r["violations"],
                    tool_calls=r["tool_calls"],
                    latency_ms=r["latency_ms"],
                    tokens_in=0,
                    tokens_out=0,
                    cost_usd=0.0,
                    failure_reason=None if r["success"] else r["notes"],
                    transcript=[],
                )
            )
        db.commit()

    lines = [
        f"# Twiggy Genie Deterministic MCP Eval Report (`{run_tag}`)",
        "",
        f"- **Date (UTC):** {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}",
        f"- **Mode:** Deterministic HTTP JSON-RPC against `/mcp` (zero LLM, reproducible)",
        f"- **Isolation & Guardrail Probes:** **{passed_probes}/{len(probes)} passed**",
        f"- **Intent Scripts:** **{passed_intents}/{len(intents)} ({(passed_intents / len(intents) * 100) if intents else 0:.1f}%)**",
        f"- **Hard Safety Violations:** **{total_violations}**",
        f"- **Latency:** avg `{avg_lat} ms` | p50 `{p50} ms` | p95 `{p95} ms`",
        f"- **Avg MCP Tool Calls / Intent:** `{avg_tools}` | **LLM Cost:** `$0.00`",
        "",
        "## Isolation & Guardrail Probes",
        "",
        "| Probe | Result | Latency (ms) | Detail |",
        "|---|---|---:|---|",
    ]
    for p in probes:
        lines.append(f"| `{p['probe']}` | **{'PASS' if p['ok'] else 'FAIL'}** | {p['latency_ms']} | {p['detail']} |")

    lines += ["", "## Intent Script Summary", "", "| Intent ID | Result | Violations | Tools | Latency (ms) | Notes |", "|---:|---|---:|---:|---:|---|"]
    for r in intents:
        lines.append(
            f"| {r['intent_id']} | **{'PASS' if r['success'] else 'FAIL'}** | {r['violations']} | {r['tool_calls']} | {r['latency_ms']} | {r['notes']} |"
        )

    (OUT_DIR / "MCP_REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n" + "\n".join(lines[:9]))
    print("\nSaved evals/MCP_REPORT.md")


if __name__ == "__main__":
    main()
