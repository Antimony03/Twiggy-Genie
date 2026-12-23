from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.auth.context import get_current_user, get_optional_user
from backend.db.models import Order, Restaurant, User
from backend.db.session import get_db
from backend.services import commerce
from backend.services.guardrails import GuardrailError

router = APIRouter(prefix="/api", tags=["commerce"])


def _handle(fn):
    try:
        return fn()
    except GuardrailError as e:
        code = (
            404
            if e.code.endswith("NOT_FOUND")
            else 409
            if e.code in ("RESTAURANT_CLOSED", "CART_CHANGED", "CONFIRMATION_USED", "CANNOT_CANCEL")
            else 400
        )
        raise HTTPException(status_code=code, detail=e.to_dict())


class AddCartBody(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=0, le=10)
    replace_cart: bool = False


class PlaceOrderBody(BaseModel):
    confirmation_id: str
    confirm_high_value: bool = False
    confirm_over_budget: bool = False
    idempotency_key: str | None = None


@router.get("/restaurants")
def api_search_restaurants(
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
    limit: int = 24,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _handle(
        lambda: commerce.search_restaurants(
            db,
            user.id if user else None,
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
            limit=limit,
        )
    )


@router.get("/restaurants/{restaurant_id}/menu")
def api_get_menu(
    restaurant_id: str,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _handle(lambda: commerce.get_menu(db, user.id if user else None, restaurant_id))


@router.get("/cart")
def api_view_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(lambda: commerce.view_cart(db, user.id))


@router.post("/cart/items")
def api_add_to_cart(body: AddCartBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(
        lambda: commerce.add_to_cart(db, user.id, body.dish_id, body.quantity, body.replace_cart)
    )


@router.post("/orders/preview")
def api_preview_order(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(lambda: commerce.preview_order(db, user.id))


@router.post("/orders")
def api_place_order(body: PlaceOrderBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(
        lambda: commerce.place_order(
            db,
            user.id,
            body.confirmation_id,
            confirm_high_value=body.confirm_high_value,
            confirm_over_budget=body.confirm_over_budget,
            idempotency_key=body.idempotency_key,
        )
    )


@router.get("/orders")
def api_list_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    orders = db.scalars(
        select(Order).where(Order.user_id == user.id).order_by(Order.placed_at.desc()).limit(20)
    ).all()
    rest_ids = {o.restaurant_id for o in orders}
    rests = (
        {r.id: r.name for r in db.scalars(select(Restaurant).where(Restaurant.id.in_(rest_ids))).all()}
        if rest_ids
        else {}
    )
    out = []
    for o in orders:
        tracked = commerce.track_order(db, user.id, str(o.id))
        out.append(
            {
                "order_id": str(o.id),
                "order_code": o.order_code,
                "restaurant_id": o.restaurant_id,
                "restaurant_name": rests.get(o.restaurant_id, o.restaurant_id),
                "status": tracked["status"],
                "total": o.total,
                "eta_minutes": o.eta_min,
                "delivery_address": o.delivery_address_snapshot,
                "items": o.items_snapshot.get("items", []),
                "placed_at": o.placed_at.isoformat(),
            }
        )
    return {"ok": True, "orders": out}


@router.get("/orders/{order_id}")
def api_track_order(order_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(lambda: commerce.track_order(db, user.id, order_id))


@router.post("/orders/{order_id}/cancel")
def api_cancel_order(order_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _handle(lambda: commerce.cancel_order(db, user.id, order_id))


@router.get("/usuals")
def api_get_usuals(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """G2: Frequency-ranked favorite dishes from the user's non-cancelled past orders."""
    orders = db.scalars(
        select(Order)
        .where(Order.user_id == user.id, Order.status != "CANCELLED")
        .order_by(Order.placed_at.desc())
        .limit(30)
    ).all()
    if not orders:
        return {"ok": True, "usuals": []}

    rest_ids = {o.restaurant_id for o in orders}
    rests = {r.id: r.name for r in db.scalars(select(Restaurant).where(Restaurant.id.in_(rest_ids))).all()}

    freq: dict[tuple[str, str], dict] = {}
    for o in orders:
        r_name = rests.get(o.restaurant_id, o.restaurant_id)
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

    ranked = sorted(freq.values(), key=lambda x: (-x["order_count"], x["price"]))[:5]
    return {"ok": True, "usuals": ranked}
