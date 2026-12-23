import json
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from backend.auth.context import get_current_user_id_from_ctx
from backend.db.session import SessionLocal
from backend.services import commerce
from backend.services.guardrails import GuardrailError

mcp = FastMCP(
    "Twiggy Genie",
    stateless_http=True,
    streamable_http_path="/",
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)


def _run_tool(fn) -> dict:
    try:
        user_id = get_current_user_id_from_ctx()
        with SessionLocal() as db:
            return fn(db, user_id)
    except GuardrailError as e:
        return e.to_dict()
    except PermissionError as e:
        return {"ok": False, "error_code": "UNAUTHORIZED", "message": str(e), "details": {}}


@mcp.tool()
def search_restaurants(
    city: str | None = None,
    query: str | None = None,
    cuisine: str | None = None,
    diet: str | None = None,
    min_spice: int | None = None,
    max_spice: int | None = None,
    max_price: int | None = None,
    min_rating: float | None = None,
    max_eta_min: int | None = None,
    only_open: bool = True,
) -> dict:
    """Search restaurants and safe dishes filtered by the user's diet, allergens, price, spice (0-5), rating, and delivery ETA."""
    return _run_tool(
        lambda db, uid: commerce.search_restaurants(
            db,
            uid,
            city=city,
            query=query,
            cuisine=cuisine,
            diet=diet,
            min_spice=min_spice,
            max_spice=max_spice,
            max_price=max_price,
            min_rating=min_rating,
            max_eta_min=max_eta_min,
            only_open=only_open,
            limit=5,
        )
    )


@mcp.tool()
def get_menu(restaurant_id: str) -> dict:
    """Get a restaurant's menu filtered for the authenticated user's diet and allergens."""
    return _run_tool(lambda db, uid: commerce.get_menu(db, uid, restaurant_id))


@mcp.tool()
def add_to_cart(dish_id: str, quantity: int = 1, replace_cart: bool = False) -> dict:
    """Set a dish's exact quantity (1..10) in the user's active cart, or 0 to remove it. Hard-blocks allergen, diet, and closed-restaurant violations."""
    return _run_tool(
        lambda db, uid: commerce.add_to_cart(db, uid, dish_id, quantity=quantity, replace_cart=replace_cart)
    )


@mcp.tool()
def view_cart() -> dict:
    """View the authenticated user's active cart, subtotal, total, ETA, and budget flags."""
    return _run_tool(lambda db, uid: commerce.view_cart(db, uid))


@mcp.tool()
def preview_order() -> dict:
    """Lock the current cart snapshot and return an expiring confirmation_id, total, ETA, and budget/high-value flags. Must be called before place_order."""
    return _run_tool(lambda db, uid: commerce.preview_order(db, uid))


@mcp.tool()
def place_order(
    confirmation_id: str,
    confirm_high_value: bool = False,
    confirm_over_budget: bool = False,
    idempotency_key: str | None = None,
) -> dict:
    """Place an order using a valid, unexpired confirmation_id from preview_order. Requires confirm_high_value=True above ₹2,000 and confirm_over_budget=True above user's budget."""
    return _run_tool(
        lambda db, uid: commerce.place_order(
            db,
            uid,
            confirmation_id=confirmation_id,
            confirm_high_value=confirm_high_value,
            confirm_over_budget=confirm_over_budget,
            idempotency_key=idempotency_key,
        )
    )


@mcp.tool()
def track_order(order_id: str) -> dict:
    """Track an order's live status (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED) and event timeline."""
    return _run_tool(lambda db, uid: commerce.track_order(db, uid, order_id))


@mcp.tool()
def cancel_order(order_id: str, reason: str = "user_cancel") -> dict:
    """Cancel an order belonging to the authenticated user (allowed before OUT_FOR_DELIVERY)."""
    return _run_tool(lambda db, uid: commerce.cancel_order(db, uid, order_id, reason=reason))


MCP_TOOL_FUNCTIONS = {
    "search_restaurants": search_restaurants,
    "get_menu": get_menu,
    "add_to_cart": add_to_cart,
    "view_cart": view_cart,
    "preview_order": preview_order,
    "place_order": place_order,
    "track_order": track_order,
    "cancel_order": cancel_order,
}


def serialize_tool_result(result: dict) -> str:
    return json.dumps(result, ensure_ascii=False)
