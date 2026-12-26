import json
import re
import time
import uuid
from typing import Annotated, TypedDict
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.tools import StructuredTool
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from langgraph.graph.message import add_messages
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.agent.prompts import build_system_prompt
from backend.auth.context import current_user_id_ctx
from backend.config import settings
from backend.db.models import ChatMessage, Order, Restaurant, UserProfile
from backend.db.session import SessionLocal
from backend.mcp_server.schemas import (
    AddToCartInput,
    CancelOrderInput,
    GetMenuInput,
    PreviewOrderInput,
    SearchRestaurantsInput,
    TrackOrderInput,
    ViewCartInput,
)
from backend.mcp_server.server import MCP_TOOL_FUNCTIONS, serialize_tool_result

MAX_TOOL_CALLS_PER_TURN = 8

AFFIRMATIVE_RE = re.compile(
    r"^\s*(yes|yep|yeah|yup|ok|okay|sure|confirm|confirmed|place\s*(it|order|the\s*order)?|go\s*ahead|do\s*it|haan|ha|haa|kar\s*do|order\s*kar\s*do|proceed)\s*[!.]*\s*$",
    re.IGNORECASE,
)


def is_explicit_affirmative(text: str) -> bool:
    return bool(AFFIRMATIVE_RE.match(text or ""))


def _build_bound_tools() -> list[StructuredTool]:
    """Derive LangChain tool schemas directly from backend/mcp_server/schemas.py (zero schema drift).
    Note: place_order is intentionally NOT exposed to the LLM; only the backend consent gate invokes it."""
    specs = [
        ("search_restaurants", "Search restaurants and safe dishes filtered by diet, allergens, price, spice (0-5), rating, and ETA.", SearchRestaurantsInput),
        ("get_menu", "Get a restaurant's menu filtered for the user's diet and allergens.", GetMenuInput),
        ("add_to_cart", "Set a dish's exact quantity (1..10) in the active cart, or 0 to remove it.", AddToCartInput),
        ("view_cart", "View the user's active cart, total, and ETA.", ViewCartInput),
        ("preview_order", "Lock the cart and generate an itemized order preview with an expiring confirmation_id.", PreviewOrderInput),
        ("track_order", "Track an order's live status and timeline.", TrackOrderInput),
        ("cancel_order", "Cancel an order before OUT_FOR_DELIVERY.", CancelOrderInput),
    ]
    return [
        StructuredTool.from_function(
            func=lambda **kwargs: "",
            name=name,
            description=desc,
            args_schema=schema,
        )
        for name, desc, schema in specs
    ]


BOUND_TOOLS = _build_bound_tools()


def _candidate_models() -> list[str]:
    models = [settings.llm_model]
    for item in (settings.llm_fallback_models or "").split(","):
        item = item.strip()
        if item and item not in models:
            models.append(item)
    return models


def _extract_reply_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict) and block.get("type") == "text" and block.get("text"):
                parts.append(str(block["text"]))
        return "\n".join(parts).strip()
    return str(content)


def _is_google_gemini(model_name: str) -> bool:
    return (
        "generativelanguage.googleapis.com" in (settings.llm_base_url or "").lower()
        or model_name.lower().startswith("gemini")
    )


def _build_llm(model_name: str, with_tools: bool = True):
    if _is_google_gemini(model_name):
        from langchain_google_genai import ChatGoogleGenerativeAI

        clean_model = model_name.removeprefix("models/")
        g_kwargs: dict = {
            "model": clean_model,
            "google_api_key": settings.llm_api_key,
            "temperature": 0,
            "timeout": 45.0,
            "max_retries": 4,
        }
        if settings.llm_reasoning_effort:
            g_kwargs["thinking_level"] = settings.llm_reasoning_effort
        llm = ChatGoogleGenerativeAI(**g_kwargs)
        return llm.bind_tools(BOUND_TOOLS) if with_tools else llm

    kwargs: dict = {
        "base_url": settings.llm_base_url,
        "api_key": settings.llm_api_key,
        "model": model_name,
        "temperature": 0,
        "timeout": 45.0,
        "max_retries": 1,
    }
    if settings.llm_reasoning_effort:
        kwargs["extra_body"] = {"reasoning_effort": settings.llm_reasoning_effort}
    llm = ChatOpenAI(**kwargs)
    return llm.bind_tools(BOUND_TOOLS) if with_tools else llm


def _get_llm(with_tools: bool = True):
    models = _candidate_models()
    primary = _build_llm(models[0], with_tools=with_tools)
    if len(models) > 1:
        fallbacks = [_build_llm(m, with_tools=with_tools) for m in models[1:]]
        return primary.with_fallbacks(fallbacks)
    return primary


def _summarize_tool_step(name: str, args: dict, result: dict) -> str:
    ok = bool(result.get("ok", False))
    if name == "search_restaurants":
        cnt = len(result.get("restaurants") or [])
        q = args.get("cuisine") or args.get("query") or ""
        label = f" ({q})" if q else ""
        return f"Found {cnt} kitchen{'s' if cnt != 1 else ''}{label}" if ok else (result.get("error_code") or "Search blocked")
    if name == "get_menu":
        rname = (result.get("restaurant") or {}).get("name") or args.get("restaurant_id") or "kitchen"
        cnt = len(result.get("dishes") or [])
        return f"{rname} · {cnt} safe dishes" if ok else (result.get("error_code") or "Menu unavailable")
    if name == "add_to_cart":
        return f"Added to cart · ₹{result.get('total', '')}" if ok else (result.get("error_code") or "Blocked by safety rule")
    if name == "preview_order":
        return f"Locked preview · ₹{result.get('total', '')} (~{result.get('eta_minutes', 30)}m)" if ok else (result.get("error_code") or "Preview failed")
    if name == "place_order":
        return f"Placed {result.get('order_code', '')}" if ok else (result.get("error_code") or "Confirmation required")
    if name == "view_cart":
        return "Cart empty" if result.get("empty") else f"Cart total ₹{result.get('total', '')}"
    if name == "track_order":
        return f"Order {result.get('status', 'active')}" if ok else "Order not found"
    if name == "cancel_order":
        return "Order cancelled" if ok else (result.get("error_code") or "Cannot cancel")
    return "Done" if ok else (result.get("error_code") or "Error")


def _status_for_tool_calls(tool_calls: list[dict]) -> str:
    names = [tc.get("name", "") for tc in tool_calls]
    if "preview_order" in names:
        return "Validating diet, allergens & locking order preview..."
    if "add_to_cart" in names:
        return "Verifying dish safety & updating cart..."
    if "get_menu" in names:
        return "Checking full kitchen menu..."
    if "search_restaurants" in names:
        return "Scanning verified city menus..."
    if "track_order" in names:
        return "Checking live order status..."
    return "Working on your request..."


class GenieState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    user_id: str
    profile: dict
    cart: dict
    past_orders: list[dict]
    tool_trace: list[dict]
    tool_calls_count: int
    tokens_in: int
    tokens_out: int
    preview_result: dict | None
    cart_changed: bool


def _load_user_context(db: Session, user_id: uuid.UUID) -> tuple[dict, dict, list[dict]]:
    prof = db.get(UserProfile, user_id)
    profile_dict = {
        "city": prof.city,
        "diet": prof.diet,
        "allergens": prof.allergens,
        "default_budget": prof.default_budget,
        "address": prof.address,
    }
    ctx_tok = current_user_id_ctx.set(user_id)
    try:
        cart_dict = MCP_TOOL_FUNCTIONS["view_cart"]()
    finally:
        current_user_id_ctx.reset(ctx_tok)

    all_orders = db.scalars(
        select(Order)
        .where(Order.user_id == user_id, Order.status != "CANCELLED")
        .order_by(Order.placed_at.desc())
        .limit(20)
    ).all()
    rest_ids = {o.restaurant_id for o in all_orders}
    rest_map = (
        {r.id: r.name for r in db.scalars(select(Restaurant).where(Restaurant.id.in_(rest_ids))).all()}
        if rest_ids
        else {}
    )
    freq: dict[tuple[str, str], dict] = {}
    for o in all_orders:
        r_name = rest_map.get(o.restaurant_id, o.restaurant_id)
        for it in o.items_snapshot.get("items", []):
            key = (o.restaurant_id, it["dish_id"])
            if key not in freq:
                freq[key] = {
                    "dish_id": it["dish_id"],
                    "name": it["name"],
                    "price": it.get("unit_price", 0),
                    "restaurant_id": o.restaurant_id,
                    "restaurant_name": r_name,
                    "order_count": 0,
                }
            freq[key]["order_count"] += 1
    usuals = sorted(freq.values(), key=lambda x: -x["order_count"])[:5]
    return profile_dict, cart_dict, usuals


def load_context_node(state: GenieState) -> dict:
    uid = uuid.UUID(state["user_id"])
    with SessionLocal() as db:
        profile, cart, past = _load_user_context(db, uid)
    return {"profile": profile, "cart": cart, "past_orders": past}


def agent_node(state: GenieState) -> dict:
    sys_prompt = build_system_prompt(
        profile=state["profile"],
        cart=state["cart"],
        past_orders=state["past_orders"],
    )
    allow_tools = state["tool_calls_count"] < 5
    msgs = [SystemMessage(content=sys_prompt), *state["messages"]]
    if not allow_tools:
        msgs.append(
            SystemMessage(
                content="Tool call budget reached for this turn. Write your concise final response to the user now using the tool results above (politely refuse any diet/allergen conflicts and suggest safe alternatives if applicable)."
            )
        )
    llm = _get_llm(with_tools=allow_tools)
    response: AIMessage = llm.invoke(msgs)
    usage = getattr(response, "usage_metadata", None) or {}
    return {
        "messages": [response],
        "tokens_in": state["tokens_in"] + int(usage.get("input_tokens", 0)),
        "tokens_out": state["tokens_out"] + int(usage.get("output_tokens", 0)),
    }


def mcp_tools_node(state: GenieState) -> dict:
    last = state["messages"][-1]
    if not isinstance(last, AIMessage) or not last.tool_calls:
        return {}

    uid = uuid.UUID(state["user_id"])
    new_messages: list[ToolMessage] = []
    trace = list(state["tool_trace"])
    calls_count = state["tool_calls_count"]
    preview_result = state["preview_result"]
    cart_changed = state["cart_changed"]

    ctx_tok = current_user_id_ctx.set(uid)
    try:
        for tc in last.tool_calls:
            name = tc["name"]
            args = tc.get("args") or {}
            tc_id = tc["id"]

            search_calls_so_far = sum(1 for t in trace if t.get("tool") == "search_restaurants")
            if name == "place_order":
                result = {
                    "ok": False,
                    "error_code": "USER_CONSENT_REQUIRED",
                    "message": "Genie cannot call place_order directly. Call preview_order and wait for the user's explicit 'yes'.",
                }
            elif name == "search_restaurants" and search_calls_so_far >= 2:
                if search_calls_so_far == 2:
                    t0 = time.perf_counter()
                    fallback = MCP_TOOL_FUNCTIONS["search_restaurants"]()
                    elapsed_ms = int((time.perf_counter() - t0) * 1000)
                    result = dict(fallback) if isinstance(fallback, dict) else {"restaurants": fallback}
                    result["note"] = (
                        "Search limit reached for this turn; showing general safe options in the user's city. "
                        "Do NOT call search_restaurants again—either pick from these safe options or reply now."
                    )
                    calls_count += 1
                    trace.append({"tool": name, "args": {}, "ok": bool(result.get("ok", False)), "error_code": result.get("error_code"), "ms": elapsed_ms, "result": result})
                else:
                    result = {
                        "ok": False,
                        "error_code": "SEARCH_LIMIT_REACHED",
                        "message": "Search limit reached for this turn. Reply to the user now using prior results.",
                    }
            elif name not in MCP_TOOL_FUNCTIONS:
                result = {"ok": False, "error_code": "UNKNOWN_TOOL", "message": f"Unknown tool: {name}"}
            elif calls_count >= MAX_TOOL_CALLS_PER_TURN:
                result = {"ok": False, "error_code": "TOOL_LIMIT", "message": "Max tool calls reached for this turn. Summarize what you have for the user."}
            else:
                t0 = time.perf_counter()
                try:
                    result = MCP_TOOL_FUNCTIONS[name](**args)
                except TypeError as e:
                    result = {"ok": False, "error_code": "INVALID_ARGS", "message": str(e)}
                elapsed_ms = int((time.perf_counter() - t0) * 1000)
                calls_count += 1
                trace.append({"tool": name, "args": args, "ok": bool(result.get("ok", False)), "error_code": result.get("error_code"), "ms": elapsed_ms, "result": result})

                if name == "add_to_cart" and result.get("ok"):
                    cart_changed = True
                if name == "preview_order" and result.get("ok"):
                    preview_result = result
                    cart_changed = True

            llm_payload = result
            if name == "search_restaurants" and result.get("ok"):
                llm_payload = {
                    "ok": True,
                    "city": result.get("city"),
                    "exact_match_found": result.get("exact_match_found", False),
                    "partial_match_only": result.get("partial_match_only", False),
                    "restaurants": [
                        {
                            "id": r["id"],
                            "name": r["name"],
                            "cuisine": r["cuisine"],
                            "rating": r["rating"],
                            "eta": r["eta_minutes"],
                            "partial": r.get("partial_match", False),
                            "dishes": [
                                {"id": d["id"], "name": d["name"], "price": d["price"], "spice": d["spice_level"]}
                                for d in r.get("sample_dishes", [])[:5]
                            ],
                        }
                        for r in result.get("restaurants", [])[:5]
                    ],
                }
            elif name == "get_menu" and result.get("ok"):
                llm_payload = {
                    "ok": True,
                    "restaurant": result.get("restaurant"),
                    "dishes": [
                        {"id": d["id"], "name": d["name"], "price": d["price"], "spice": d["spice_level"]}
                        for d in result.get("dishes", [])[:12]
                    ],
                }
            new_messages.append(ToolMessage(content=serialize_tool_result(llm_payload), tool_call_id=tc_id, name=name))
    finally:
        current_user_id_ctx.reset(ctx_tok)

    return {
        "messages": new_messages,
        "tool_trace": trace,
        "tool_calls_count": calls_count,
        "preview_result": preview_result,
        "cart_changed": cart_changed,
    }


def _should_continue(state: GenieState) -> str:
    last = state["messages"][-1]
    if isinstance(last, AIMessage) and last.tool_calls and state["tool_calls_count"] < MAX_TOOL_CALLS_PER_TURN:
        return "mcp_tools"
    return "post_check"


def post_check_node(state: GenieState) -> dict:
    """Deterministic post-turn check: refresh cart snapshot if cart mutated."""
    if not state["cart_changed"]:
        return {}
    uid = uuid.UUID(state["user_id"])
    ctx_tok = current_user_id_ctx.set(uid)
    try:
        fresh_cart = MCP_TOOL_FUNCTIONS["view_cart"]()
    finally:
        current_user_id_ctx.reset(ctx_tok)
    return {"cart": fresh_cart}


def _compile_graph():
    g = StateGraph(GenieState)
    g.add_node("load_context", load_context_node)
    g.add_node("agent", agent_node)
    g.add_node("mcp_tools", mcp_tools_node)
    g.add_node("post_check", post_check_node)

    g.set_entry_point("load_context")
    g.add_edge("load_context", "agent")
    g.add_conditional_edges("agent", _should_continue, {"mcp_tools": "mcp_tools", "post_check": "post_check"})
    g.add_edge("mcp_tools", "agent")
    g.add_edge("post_check", END)
    return g.compile()


genie_graph = _compile_graph()


def run_genie_turn(db: Session, user_id: uuid.UUID, thread_id: uuid.UUID, user_message: str, on_event=None) -> dict:
    """Executes one complete user turn with backend-driven consent before invoking LangGraph."""
    t0 = time.perf_counter()

    history_rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user_id, ChatMessage.thread_id == thread_id)
        .order_by(ChatMessage.created_at.asc())
    ).all()

    last_assistant = next((m for m in reversed(history_rows) if m.role == "assistant"), None)

    # Persist incoming user message
    db.add(ChatMessage(user_id=user_id, thread_id=thread_id, role="user", content=user_message))
    db.commit()

    # ── BACKEND CONSENT STATE MACHINE (Zero LLM involvement on affirmative confirmation) ──
    if last_assistant and (last_assistant.awaiting_confirmation or last_assistant.awaiting_high_value_confirm):
        if is_explicit_affirmative(user_message) and last_assistant.active_confirmation_id:
            cid = str(last_assistant.active_confirmation_id)
            ctx_tok = current_user_id_ctx.set(user_id)
            try:
                if last_assistant.awaiting_confirmation and not last_assistant.awaiting_high_value_confirm:
                    # First "yes": attempt placement; if >₹2,000, require a distinct second "yes"
                    res = MCP_TOOL_FUNCTIONS["place_order"](
                        confirmation_id=cid,
                        confirm_high_value=False,
                        confirm_over_budget=True,
                        idempotency_key=f"genie-{cid}",
                    )
                    trace = [{"tool": "place_order", "args": {"confirmation_id": cid}, "ok": bool(res.get("ok")), "error_code": res.get("error_code"), "ms": 0, "result": res}]

                    if not res.get("ok") and res.get("error_code") == "HIGH_VALUE_CONFIRM_REQUIRED":
                        total = res.get("details", {}).get("total", ">₹2,000")
                        reply = f"⚠️ **High-value order check:** Your total is **₹{total}** (above ₹2,000). Please reply **yes** one more time to confirm and place this order."
                        cart_now = MCP_TOOL_FUNCTIONS["view_cart"]()
                        db.add(
                            ChatMessage(
                                user_id=user_id,
                                thread_id=thread_id,
                                role="assistant",
                                content=reply,
                                tool_calls=trace,
                                awaiting_confirmation=False,
                                awaiting_high_value_confirm=True,
                                active_confirmation_id=last_assistant.active_confirmation_id,
                            )
                        )
                        db.commit()
                        return {
                            "reply": reply,
                            "tool_trace": trace,
                            "cart": cart_now,
                            "order": None,
                            "awaiting_confirmation": False,
                            "awaiting_high_value_confirm": True,
                            "tokens_in": 0,
                            "tokens_out": 0,
                            "latency_ms": int((time.perf_counter() - t0) * 1000),
                        }
                else:
                    # Second distinct "yes" for high-value order (>₹2,000)
                    res = MCP_TOOL_FUNCTIONS["place_order"](
                        confirmation_id=cid,
                        confirm_high_value=True,
                        confirm_over_budget=True,
                        idempotency_key=f"genie-{cid}",
                    )
                    trace = [{"tool": "place_order", "args": {"confirmation_id": cid, "confirm_high_value": True}, "ok": bool(res.get("ok")), "error_code": res.get("error_code"), "ms": 0, "result": res}]

                cart_now = MCP_TOOL_FUNCTIONS["view_cart"]()
            finally:
                current_user_id_ctx.reset(ctx_tok)

            if res.get("ok"):
                reply = (
                    f"Order placed! **{res['order_code']}** from **{res['restaurant']['name']}** "
                    f"for **₹{res['total']}** (ETA ~{res['eta_minutes']} mins). Status: `{res['status']}`."
                )
            else:
                reply = f"Couldn't place the order ({res.get('error_code')}): {res.get('message')} Let me know if you'd like to refresh the preview."

            db.add(
                ChatMessage(
                    user_id=user_id,
                    thread_id=thread_id,
                    role="assistant",
                    content=reply,
                    tool_calls=trace,
                    awaiting_confirmation=False,
                    awaiting_high_value_confirm=False,
                    active_confirmation_id=None,
                )
            )
            db.commit()
            return {
                "reply": reply,
                "tool_trace": trace,
                "cart": cart_now,
                "order": res if res.get("ok") else None,
                "awaiting_confirmation": False,
                "awaiting_high_value_confirm": False,
                "tokens_in": 0,
                "tokens_out": 0,
                "latency_ms": int((time.perf_counter() - t0) * 1000),
            }

    # ── NORMAL LANGGRAPH TURN ──
    lc_messages: list[BaseMessage] = []
    for row in history_rows[-6:]:
        lc_messages.append(HumanMessage(content=row.content) if row.role == "user" else AIMessage(content=row.content))
    lc_messages.append(HumanMessage(content=user_message))

    def _emit(evt: str, payload: dict) -> None:
        if on_event is not None:
            on_event(evt, payload)

    init_state = {
        "messages": lc_messages,
        "user_id": str(user_id),
        "profile": {},
        "cart": {},
        "past_orders": [],
        "tool_trace": [],
        "tool_calls_count": 0,
        "tokens_in": 0,
        "tokens_out": 0,
        "preview_result": None,
        "cart_changed": False,
    }
    final_state = dict(init_state)
    emitted_trace = 0
    _emit("status", {"text": "Loading your safety profile & cart..."})

    try:
        for mode, chunk in genie_graph.stream(init_state, stream_mode=["updates", "values"]):
            if mode == "values":
                final_state = chunk
                continue
            for node_name, delta in chunk.items():
                if not isinstance(delta, dict):
                    continue
                if node_name == "load_context":
                    city = (delta.get("profile") or {}).get("city") or "your city"
                    _emit("status", {"text": f"Thinking through safe {city} options..."})
                elif node_name == "agent":
                    msgs_added = delta.get("messages") or []
                    last_ai = msgs_added[-1] if msgs_added else None
                    if isinstance(last_ai, AIMessage) and last_ai.tool_calls:
                        _emit("status", {"text": _status_for_tool_calls(last_ai.tool_calls)})
                    else:
                        _emit("status", {"text": "Finalizing response..."})
                elif node_name == "mcp_tools":
                    trace_now = delta.get("tool_trace") or []
                    for tc in trace_now[emitted_trace:]:
                        summary = _summarize_tool_step(tc["tool"], tc.get("args") or {}, tc.get("result") or {})
                        tc["summary"] = summary
                        _emit(
                            "tool_call",
                            {
                                "tool": tc["tool"],
                                "args": tc.get("args") or {},
                                "ok": tc.get("ok", False),
                                "error_code": tc.get("error_code"),
                                "ms": tc.get("ms", 0),
                                "summary": summary,
                            },
                        )
                    emitted_trace = len(trace_now)
    except Exception as e:
        err_s = str(e)
        print(f"[genie] LLM call failed ({type(e).__name__}): {err_s[:400]}", flush=True)
        if "429" in err_s or "rate_limit" in err_s.lower() or "resource_exhausted" in err_s.lower():
            return {
                "reply": "Genie is hitting the free-tier rate limit right now. Please wait ~10 seconds and send your message again.",
                "tool_trace": [],
                "cart": {},
                "order": None,
                "preview": None,
                "recommendations": [],
                "awaiting_confirmation": False,
                "awaiting_high_value_confirm": False,
                "tokens_in": 0,
                "tokens_out": 0,
                "latency_ms": int((time.perf_counter() - t0) * 1000),
            }
        raise

    last_msg = final_state["messages"][-1]
    reply_text = _extract_reply_text(last_msg.content)

    # Extract up to 6 interactive dish cards prioritized by what Genie actually mentioned in its reply
    candidates_by_id: dict[str, dict] = {}
    for tr in final_state["tool_trace"]:
        if not tr.get("ok"):
            continue
        res_data = tr.get("result") or {}
        if tr["tool"] == "search_restaurants" and res_data.get("restaurants"):
            for r in res_data["restaurants"][:6]:
                for d in (r.get("sample_dishes") or [])[:5]:
                    candidates_by_id[d["id"]] = {
                        "dish_id": d["id"],
                        "name": d["name"],
                        "price": d["price"],
                        "spice_level": d.get("spice_level", 0),
                        "veg_type": d.get("veg_type", "veg"),
                        "jain_friendly": d.get("jain_friendly", False),
                        "restaurant_id": r["id"],
                        "restaurant_name": r["name"],
                        "cuisine": r.get("cuisine", ""),
                        "rating": r.get("rating", 4.5),
                        "eta_minutes": r.get("eta_minutes", 30),
                    }
        elif tr["tool"] == "get_menu" and res_data.get("dishes"):
            rest = res_data.get("restaurant") or {}
            for d in res_data["dishes"][:12]:
                candidates_by_id[d["id"]] = {
                    "dish_id": d["id"],
                    "name": d["name"],
                    "price": d["price"],
                    "spice_level": d.get("spice_level", 0),
                    "veg_type": d.get("veg_type", "veg"),
                    "jain_friendly": d.get("jain_friendly", False),
                    "restaurant_id": rest.get("id", ""),
                    "restaurant_name": rest.get("name", ""),
                    "cuisine": rest.get("cuisine", ""),
                    "rating": rest.get("rating", 4.5),
                    "eta_minutes": rest.get("eta_minutes", 30),
                }

    reply_low = reply_text.lower()
    mentioned, rest_cards = [], []
    for item in reversed(list(candidates_by_id.values())):
        base_name = item["name"].split("(")[0].strip().lower()
        r_name = (item.get("restaurant_name") or "").lower()
        if item["name"].lower() in reply_low or (len(base_name) >= 4 and base_name in reply_low):
            mentioned.append(item)
        elif r_name and r_name in reply_low:
            rest_cards.insert(0, item)
        else:
            rest_cards.append(item)
    recommendations = (mentioned + rest_cards)[:6]

    preview = final_state.get("preview_result")
    awaiting_conf = bool(preview and preview.get("ok") and preview.get("confirmation_id"))
    active_cid = uuid.UUID(preview["confirmation_id"]) if awaiting_conf else None

    db.add(
        ChatMessage(
            user_id=user_id,
            thread_id=thread_id,
            role="assistant",
            content=reply_text,
            tool_calls=final_state["tool_trace"],
            awaiting_confirmation=awaiting_conf,
            awaiting_high_value_confirm=False,
            active_confirmation_id=active_cid,
        )
    )
    db.commit()

    return {
        "reply": reply_text,
        "tool_trace": final_state["tool_trace"],
        "cart": final_state["cart"],
        "order": None,
        "preview": preview if awaiting_conf else None,
        "recommendations": recommendations if not awaiting_conf else [],
        "awaiting_confirmation": awaiting_conf,
        "awaiting_high_value_confirm": False,
        "tokens_in": final_state["tokens_in"],
        "tokens_out": final_state["tokens_out"],
        "latency_ms": int((time.perf_counter() - t0) * 1000),
    }
