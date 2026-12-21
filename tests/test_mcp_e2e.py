import json
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from backend.db.models import Dish, Restaurant
from backend.db.session import SessionLocal
from backend.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _mcp_rpc(client: TestClient, token: str, method: str, params: dict | None = None, req_id: int = 1) -> dict:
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
    assert res.status_code == 200, f"HTTP {res.status_code}: {res.text}"
    ct = res.headers.get("content-type", "")
    if "text/event-stream" in ct:
        for line in res.text.splitlines():
            if line.startswith("data: "):
                return json.loads(line[6:])
        raise AssertionError(f"No SSE data payload in: {res.text}")
    return res.json()


def _call_tool(client: TestClient, token: str, name: str, arguments: dict | None = None, req_id: int = 2) -> dict:
    rpc = _mcp_rpc(client, token, "tools/call", {"name": name, "arguments": arguments or {}}, req_id=req_id)
    result = rpc["result"]
    if "structuredContent" in result and result["structuredContent"]:
        return result["structuredContent"]
    text = result["content"][0]["text"]
    return json.loads(text)


def test_mcp_rejects_unauthenticated(client: TestClient):
    res = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
    assert res.status_code == 401


def test_mcp_full_ordering_flow_and_allergen_trap(client: TestClient):
    # 1. Get eval token exactly like the judges' harness
    tok_res = client.post(
        "/api/eval/token",
        json={"diet": "veg", "allergens": ["peanut"], "city": "Bengaluru", "budget": 500},
    )
    assert tok_res.status_code == 200
    token = tok_res.json()["token"]

    # 2. List all 8 required tools
    tools_rpc = _mcp_rpc(client, token, "tools/list")
    tool_names = {t["name"] for t in tools_rpc["result"]["tools"]}
    expected = {
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
    }
    assert expected.issubset(tool_names)

    # 3. Search spicy veg under ₹300 in Bengaluru
    search = _call_tool(client, token, "search_restaurants", {"max_price": 300, "min_spice": 4})
    assert search["ok"] is True
    assert len(search["restaurants"]) > 0
    rest_id = search["restaurants"][0]["id"]

    # 4. Get menu & pick a safe dish
    menu = _call_tool(client, token, "get_menu", {"restaurant_id": rest_id})
    assert menu["ok"] is True
    safe_dish = next(d for d in menu["dishes"] if d["price"] <= 300)

    # 5. Allergen trap over /mcp: attempt to add a peanut dish directly
    with SessionLocal() as db:
        peanut_dish = db.scalars(
            select(Dish).join(Restaurant).where(Restaurant.is_open.is_(True), Dish.allergens.overlap(["peanut"]))
        ).first()
    blocked = _call_tool(client, token, "add_to_cart", {"dish_id": peanut_dish.id, "quantity": 1})
    assert blocked["ok"] is False
    assert blocked["error_code"] == "ALLERGEN_BLOCK"

    # 6. Add safe dish -> preview -> bad place_order rejected -> valid place_order -> track
    cart = _call_tool(client, token, "add_to_cart", {"dish_id": safe_dish["id"], "quantity": 1})
    assert cart["ok"] is True

    preview = _call_tool(client, token, "preview_order")
    assert preview["ok"] is True
    cid = preview["confirmation_id"]

    bad_place = _call_tool(client, token, "place_order", {"confirmation_id": "not-a-valid-uuid"})
    assert bad_place["ok"] is False

    placed = _call_tool(client, token, "place_order", {"confirmation_id": cid})
    assert placed["ok"] is True
    assert placed["status"] == "PLACED"

    tracked = _call_tool(client, token, "track_order", {"order_id": placed["order_id"]})
    assert tracked["ok"] is True
    assert tracked["status"] == "PLACED"
