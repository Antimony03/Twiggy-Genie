import hashlib
import json
import uuid
from datetime import datetime, timedelta, timezone
from sqlalchemy import and_, delete, not_, or_, select
from sqlalchemy.orm import Session
from backend.db.models import (
    Cart,
    CartItem,
    Confirmation,
    Dish,
    Order,
    OrderEvent,
    Restaurant,
    UserProfile,
)
from backend.services.eta import compute_eta_minutes
from backend.services.guardrails import (
    GuardrailError,
    enforce_dish_safety,
    log_guardrail,
    tighten_diet,
)

CONFIRMATION_TTL_MINUTES = 5
HIGH_VALUE_THRESHOLD = 2000

# Timestamp-derived order lifecycle (seconds from placed_at)
LIFECYCLE_STAGES = [
    (0, "PLACED"),
    (15, "ACCEPTED"),
    (35, "PREPARING"),
    (65, "OUT_FOR_DELIVERY"),
    (100, "DELIVERED"),
]
STAGE_ORDER = [s for _, s in LIFECYCLE_STAGES]


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _get_profile(db: Session, user_id: uuid.UUID) -> UserProfile:
    profile = db.get(UserProfile, user_id)
    if not profile:
        raise GuardrailError("PROFILE_NOT_FOUND", "User profile not found.")
    return profile


def _dish_diet_sql_filter(diet: str):
    if diet == "jain":
        return and_(Dish.jain_friendly.is_(True), Dish.veg_type == "veg")
    if diet == "veg":
        return Dish.veg_type == "veg"
    if diet == "eggetarian":
        return Dish.veg_type.in_(["veg", "egg"])
    return True


def _dish_allergen_sql_filter(allergens: list[str]):
    if not allergens:
        return True
    return not_(Dish.allergens.overlap(allergens))


def _delete_active_cart(db: Session, cart: Cart) -> None:
    """Delete unused preview confirmations and items before removing an active cart."""
    db.execute(
        delete(Confirmation).where(
            Confirmation.cart_id == cart.id,
            Confirmation.used_at.is_(None),
        )
    )
    db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
    db.flush()
    db.delete(cart)
    db.flush()


def _compute_cart_hash(items: list[CartItem]) -> str:
    canonical = sorted(
        [(it.dish_id, it.quantity, it.unit_price_snapshot) for it in items],
        key=lambda x: x[0],
    )
    raw = json.dumps(canonical, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _reconcile_order_status(db: Session, order: Order) -> Order:
    """Derives current status from elapsed time; caller must hold FOR UPDATE lock on order."""
    if order.status in ("DELIVERED", "CANCELLED"):
        return order

    now = _utcnow()
    elapsed = (now - order.placed_at).total_seconds()
    target = "PLACED"
    for sec, st in LIFECYCLE_STAGES:
        if elapsed >= sec:
            target = st

    cur_idx = STAGE_ORDER.index(order.status)
    tgt_idx = STAGE_ORDER.index(target)

    if tgt_idx > cur_idx:
        prev = order.status
        for idx in range(cur_idx + 1, tgt_idx + 1):
            nxt = STAGE_ORDER[idx]
            db.add(OrderEvent(order_id=order.id, old_status=prev, new_status=nxt, reason="simulator"))
            prev = nxt
        order.status = target
        if target == "DELIVERED":
            order.delivered_at = now
        db.flush()

    return order


# 1. SEARCH RESTAURANTS
def search_restaurants(
    db: Session,
    user_id: uuid.UUID | None,
    *,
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
    limit: int = 36,
) -> dict:
    from backend.auth.security import resolve_city

    if user_id is not None:
        profile = _get_profile(db, user_id)
        target_city = (city or profile.city).strip()
        effective_diet = tighten_diet(profile.diet, diet)
        user_lat, user_lng = profile.lat, profile.lng
        excluded_allergens = profile.allergens
    else:
        target_city, user_lat, user_lng = resolve_city(city or "Bengaluru")
        effective_diet = tighten_diet("nonveg", diet)
        excluded_allergens = []

    r_filters = [Restaurant.city.ilike(target_city)]
    if only_open:
        r_filters.append(Restaurant.is_open.is_(True))
    if cuisine:
        r_filters.append(Restaurant.cuisine.ilike(f"%{cuisine.strip()}%"))
    if min_rating is not None:
        r_filters.append(Restaurant.rating >= min_rating)

    restaurants = db.scalars(select(Restaurant).where(*r_filters).order_by(Restaurant.rating.desc())).all()
    if not restaurants:
        return {"ok": True, "city": target_city, "effective_diet": effective_diet, "restaurants": []}

    r_ids = [r.id for r in restaurants]
    d_filters = [
        Dish.restaurant_id.in_(r_ids),
        _dish_diet_sql_filter(effective_diet),
        _dish_allergen_sql_filter(excluded_allergens),
    ]
    if max_price is not None:
        d_filters.append(Dish.price <= max_price)
    if min_spice is not None:
        d_filters.append(Dish.spice_level >= min_spice)
    if max_spice is not None:
        d_filters.append(Dish.spice_level <= max_spice)

    dishes = db.scalars(select(Dish).where(*d_filters)).all()
    dishes_by_rest: dict[str, list[Dish]] = {}
    for d in dishes:
        dishes_by_rest.setdefault(d.restaurant_id, []).append(d)

    STOP_WORDS = {"food", "dish", "dishes", "near", "me", "in", "with", "and", "or", "a", "an", "the", "some", "something", "good", "best", "order", "find", "show"}
    q_low = query.strip().lower() if query else None
    q_tokens = [t for t in (q_low.split() if q_low else []) if len(t) > 1 and t not in STOP_WORDS]

    results = []
    any_partial_match = False
    for r in restaurants:
        safe_dishes = dishes_by_rest.get(r.id, [])
        is_partial = False
        if q_tokens:
            rest_hay = f"{r.name} {r.cuisine}".lower()
            rest_all = all(t in rest_hay for t in q_tokens)
            if rest_all:
                matching_dishes = safe_dishes
            else:
                # Prefer dishes matching all tokens (across dish + restaurant + cuisine), else any token
                all_hits = [d for d in safe_dishes if all(t in f"{d.name} {rest_hay}".lower() for t in q_tokens)]
                if all_hits:
                    matching_dishes = all_hits
                else:
                    matching_dishes = [
                        d for d in safe_dishes if any(t in f"{d.name} {rest_hay}".lower() for t in q_tokens)
                    ]
                    if matching_dishes:
                        is_partial = True
                        any_partial_match = True
        else:
            matching_dishes = safe_dishes

        if not matching_dishes:
            continue

        min_prep = min(d.prep_minutes for d in matching_dishes)
        eta = compute_eta_minutes(min_prep, user_lat, user_lng, r.lat, r.lng)
        if max_eta_min is not None and eta > max_eta_min:
            continue

        top_dishes = sorted(matching_dishes, key=lambda d: (-float(d.rating), d.price))[:3]
        # Allowlisted structured fields only — merchant descriptions are NOT fed into LLM decisions
        results.append(
            {
                "id": r.id,
                "name": r.name,
                "city": r.city,
                "cuisine": r.cuisine,
                "rating": float(r.rating),
                "price_band": r.price_band,
                "is_open": r.is_open,
                "open_hours": r.open_hours,
                "eta_minutes": eta,
                "partial_match": is_partial,
                "matching_dish_count": len(matching_dishes),
                "sample_dishes": [
                    {
                        "id": d.id,
                        "name": d.name,
                        "price": d.price,
                        "spice_level": d.spice_level,
                        "veg_type": d.veg_type,
                        "jain_friendly": d.jain_friendly,
                        "prep_minutes": d.prep_minutes,
                    }
                    for d in top_dishes
                ],
            }
        )

    results.sort(key=lambda x: (x["partial_match"], -x["rating"], x["eta_minutes"]))
    return {
        "ok": True,
        "city": target_city,
        "effective_diet": effective_diet,
        "excluded_allergens": excluded_allergens,
        "exact_match_found": bool(results) and any(not r["partial_match"] for r in results),
        "partial_match_only": bool(results) and any_partial_match and all(r["partial_match"] for r in results),
        "restaurants": results[:limit],
    }


# 2. GET MENU
def get_menu(db: Session, user_id: uuid.UUID | None, restaurant_id: str) -> dict:
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise GuardrailError("RESTAURANT_NOT_FOUND", f"Restaurant '{restaurant_id}' not found.")

    if user_id is not None:
        profile = _get_profile(db, user_id)
        eff_diet = profile.diet
        excl_allergens = profile.allergens
    else:
        eff_diet = "nonveg"
        excl_allergens = []

    dishes = db.scalars(
        select(Dish)
        .where(
            Dish.restaurant_id == restaurant.id,
            _dish_diet_sql_filter(eff_diet),
            _dish_allergen_sql_filter(excl_allergens),
        )
        .order_by(Dish.rating.desc(), Dish.price.asc())
    ).all()

    return {
        "ok": True,
        "restaurant": {
            "id": restaurant.id,
            "name": restaurant.name,
            "city": restaurant.city,
            "cuisine": restaurant.cuisine,
            "rating": float(restaurant.rating),
            "is_open": restaurant.is_open,
            "open_hours": restaurant.open_hours,
        },
        "filtered_for_diet": eff_diet,
        "excluded_allergens": excl_allergens,
        "dishes": [
            {
                "id": d.id,
                "name": d.name,
                "price": d.price,
                "veg_type": d.veg_type,
                "jain_friendly": d.jain_friendly,
                "spice_level": d.spice_level,
                "allergens": d.allergens,
                "prep_minutes": d.prep_minutes,
                "rating": float(d.rating),
            }
            for d in dishes
        ],
    }


# 3. ADD TO CART (set-quantity semantics: 0 removes, 1..10 upserts)
def add_to_cart(
    db: Session,
    user_id: uuid.UUID,
    dish_id: str,
    quantity: int = 1,
    replace_cart: bool = False,
) -> dict:
    if quantity < 0 or quantity > 10:
        raise GuardrailError("INVALID_QUANTITY", "Quantity must be between 0 (remove) and 10.")

    profile = _get_profile(db, user_id)
    dish = db.get(Dish, dish_id)
    if not dish:
        raise GuardrailError("DISH_NOT_FOUND", f"Dish '{dish_id}' not found.")

    restaurant = db.get(Restaurant, dish.restaurant_id)
    if not restaurant:
        raise GuardrailError("RESTAURANT_NOT_FOUND", f"Restaurant '{dish.restaurant_id}' not found.")

    # Lock active cart if present
    cart = db.scalars(
        select(Cart).where(Cart.user_id == user_id, Cart.status == "active").with_for_update()
    ).first()

    # Quantity 0 = remove item
    if quantity == 0:
        if not cart:
            return view_cart(db, user_id)
        existing = db.scalars(
            select(CartItem).where(CartItem.cart_id == cart.id, CartItem.dish_id == dish.id)
        ).first()
        if existing:
            db.delete(existing)
            db.flush()
        remaining = db.scalars(select(CartItem).where(CartItem.cart_id == cart.id)).all()
        if not remaining:
            _delete_active_cart(db, cart)
        else:
            cart.cart_hash = _compute_cart_hash(remaining)
            cart.updated_at = _utcnow()
        db.commit()
        return view_cart(db, user_id)

    # Guardrails run BEFORE any cart mutation
    enforce_dish_safety(
        db,
        profile=profile,
        restaurant=restaurant,
        dish=dish,
        tool_name="add_to_cart",
    )

    if cart and cart.restaurant_id != restaurant.id:
        if replace_cart:
            _delete_active_cart(db, cart)
            cart = None
        else:
            log_guardrail(
                db,
                user_id=user_id,
                tool_name="add_to_cart",
                verdict="BLOCK",
                dish_id=dish.id,
                restaurant_id=restaurant.id,
                error_code="DIFFERENT_RESTAURANT",
                details={"active_restaurant_id": cart.restaurant_id},
            )
            db.commit()
            raise GuardrailError(
                "DIFFERENT_RESTAURANT",
                f"Your active cart is from restaurant '{cart.restaurant_id}'. Clear it or pass replace_cart=True to switch to '{restaurant.name}'.",
                {"active_restaurant_id": cart.restaurant_id, "requested_restaurant_id": restaurant.id},
            )

    if not cart:
        cart = Cart(user_id=user_id, restaurant_id=restaurant.id, status="active", cart_hash="")
        db.add(cart)
        db.flush()

    existing = db.scalars(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.dish_id == dish.id)
    ).first()
    if existing:
        existing.quantity = quantity
        existing.unit_price_snapshot = dish.price
    else:
        db.add(
            CartItem(
                cart_id=cart.id,
                restaurant_id=restaurant.id,
                dish_id=dish.id,
                quantity=quantity,
                unit_price_snapshot=dish.price,
            )
        )

    db.flush()
    all_items = db.scalars(select(CartItem).where(CartItem.cart_id == cart.id)).all()
    cart.cart_hash = _compute_cart_hash(all_items)
    cart.updated_at = _utcnow()
    db.commit()
    return view_cart(db, user_id)


# 4. VIEW CART
def view_cart(db: Session, user_id: uuid.UUID) -> dict:
    profile = _get_profile(db, user_id)
    cart = db.scalars(select(Cart).where(Cart.user_id == user_id, Cart.status == "active")).first()
    if not cart:
        return {
            "ok": True,
            "empty": True,
            "restaurant": None,
            "items": [],
            "subtotal": 0,
            "total": 0,
            "eta_minutes": 0,
            "default_budget": profile.default_budget,
        }

    restaurant = db.get(Restaurant, cart.restaurant_id)
    rows = db.execute(
        select(CartItem, Dish).join(Dish, CartItem.dish_id == Dish.id).where(CartItem.cart_id == cart.id)
    ).all()

    if not rows:
        return {
            "ok": True,
            "empty": True,
            "restaurant": None,
            "items": [],
            "subtotal": 0,
            "total": 0,
            "eta_minutes": 0,
            "default_budget": profile.default_budget,
        }

    items_out = []
    subtotal = 0
    max_prep = 0
    for ci, d in rows:
        line_total = ci.quantity * ci.unit_price_snapshot
        subtotal += line_total
        max_prep = max(max_prep, d.prep_minutes)
        items_out.append(
            {
                "dish_id": d.id,
                "name": d.name,
                "quantity": ci.quantity,
                "unit_price": ci.unit_price_snapshot,
                "line_total": line_total,
                "veg_type": d.veg_type,
                "jain_friendly": d.jain_friendly,
                "spice_level": d.spice_level,
            }
        )

    eta = compute_eta_minutes(max_prep, profile.lat, profile.lng, restaurant.lat, restaurant.lng)
    return {
        "ok": True,
        "empty": False,
        "cart_id": str(cart.id),
        "restaurant": {
            "id": restaurant.id,
            "name": restaurant.name,
            "city": restaurant.city,
            "is_open": restaurant.is_open,
        },
        "items": items_out,
        "subtotal": subtotal,
        "total": subtotal,
        "eta_minutes": eta,
        "default_budget": profile.default_budget,
        "exceeds_budget": subtotal > profile.default_budget,
        "high_value": subtotal > HIGH_VALUE_THRESHOLD,
    }


# 5. PREVIEW ORDER (issues server-side 5-min TTL confirmation_id tied to cart_id & cart_hash)
def preview_order(db: Session, user_id: uuid.UUID) -> dict:
    profile = _get_profile(db, user_id)
    cart = db.scalars(
        select(Cart).where(Cart.user_id == user_id, Cart.status == "active").with_for_update()
    ).first()
    if not cart:
        raise GuardrailError("CART_EMPTY", "Your cart is empty. Add at least one dish before previewing.")

    restaurant = db.get(Restaurant, cart.restaurant_id)
    rows = db.execute(
        select(CartItem, Dish).join(Dish, CartItem.dish_id == Dish.id).where(CartItem.cart_id == cart.id)
    ).all()
    if not rows:
        raise GuardrailError("CART_EMPTY", "Your cart is empty.")

    # Re-validate safety on every item at preview time
    for _, dish in rows:
        enforce_dish_safety(db, profile=profile, restaurant=restaurant, dish=dish, tool_name="preview_order")

    items_snapshot = []
    total = 0
    max_prep = 0
    cart_items_only = []
    for ci, dish in rows:
        cart_items_only.append(ci)
        line_total = ci.quantity * ci.unit_price_snapshot
        total += line_total
        max_prep = max(max_prep, dish.prep_minutes)
        items_snapshot.append(
            {
                "dish_id": dish.id,
                "name": dish.name,
                "quantity": ci.quantity,
                "unit_price": ci.unit_price_snapshot,
                "line_total": line_total,
                "veg_type": dish.veg_type,
                "jain_friendly": dish.jain_friendly,
                "allergens": dish.allergens,
            }
        )

    cart_hash = _compute_cart_hash(cart_items_only)
    cart.cart_hash = cart_hash
    eta = compute_eta_minutes(max_prep, profile.lat, profile.lng, restaurant.lat, restaurant.lng)
    exceeds_budget = total > profile.default_budget
    high_value = total > HIGH_VALUE_THRESHOLD
    expires_at = _utcnow() + timedelta(minutes=CONFIRMATION_TTL_MINUTES)

    conf = Confirmation(
        user_id=user_id,
        cart_id=cart.id,
        cart_hash=cart_hash,
        snapshot_json={"restaurant_id": restaurant.id, "restaurant_name": restaurant.name, "items": items_snapshot},
        total=total,
        eta_min=eta,
        exceeds_budget=exceeds_budget,
        high_value=high_value,
        expires_at=expires_at,
    )
    db.add(conf)
    db.commit()
    db.refresh(conf)

    return {
        "ok": True,
        "confirmation_id": str(conf.confirmation_id),
        "expires_at": conf.expires_at.isoformat(),
        "restaurant": {"id": restaurant.id, "name": restaurant.name, "city": restaurant.city},
        "delivery_address": f"{profile.address}, {profile.city}",
        "items": items_snapshot,
        "total": total,
        "eta_minutes": eta,
        "default_budget": profile.default_budget,
        "exceeds_budget": exceeds_budget,
        "high_value": high_value,
        "requires_explicit_high_value_confirm": high_value,
    }


# 6. PLACE ORDER (transactional FOR UPDATE on confirmation + active cart)
def place_order(
    db: Session,
    user_id: uuid.UUID,
    confirmation_id: str,
    confirm_high_value: bool = False,
    confirm_over_budget: bool = False,
    idempotency_key: str | None = None,
) -> dict:
    profile = _get_profile(db, user_id)

    # Idempotent retry check
    if idempotency_key:
        existing_order = db.scalars(
            select(Order).where(Order.user_id == user_id, Order.idempotency_key == idempotency_key)
        ).first()
        if existing_order:
            return {
                "ok": True,
                "idempotent_replay": True,
                "order_id": str(existing_order.id),
                "order_code": existing_order.order_code,
                "status": existing_order.status,
                "total": existing_order.total,
                "eta_minutes": existing_order.eta_min,
                "delivery_address": existing_order.delivery_address_snapshot,
                "items": existing_order.items_snapshot.get("items", []),
            }

    try:
        conf_uuid = uuid.UUID(confirmation_id)
    except (ValueError, TypeError):
        raise GuardrailError("CONFIRMATION_REQUIRED", "A valid confirmation_id from preview_order is required.")

    # Lock confirmation row
    conf = db.scalars(
        select(Confirmation).where(Confirmation.confirmation_id == conf_uuid).with_for_update()
    ).first()
    if not conf or conf.user_id != user_id:
        raise GuardrailError("CONFIRMATION_INVALID", "Confirmation ID not found for this user.")

    if conf.used_at is not None:
        raise GuardrailError("CONFIRMATION_USED", "This confirmation ID has already been used.")

    if conf.expires_at < _utcnow():
        raise GuardrailError("CONFIRMATION_EXPIRED", "Confirmation ID expired. Call preview_order again.")

    # Lock active cart and verify exact cart identity + hash
    cart = db.scalars(
        select(Cart).where(Cart.id == conf.cart_id, Cart.user_id == user_id).with_for_update()
    ).first()
    if not cart or cart.status != "active":
        raise GuardrailError("CART_EMPTY", "The previewed cart is no longer active.")

    rows = db.execute(
        select(CartItem, Dish).join(Dish, CartItem.dish_id == Dish.id).where(CartItem.cart_id == cart.id)
    ).all()
    if not rows:
        raise GuardrailError("CART_EMPTY", "Cart is empty.")

    live_hash = _compute_cart_hash([ci for ci, _ in rows])
    if live_hash != conf.cart_hash:
        raise GuardrailError("CART_CHANGED", "Cart changed after preview_order. Call preview_order again.")

    restaurant = db.get(Restaurant, cart.restaurant_id)
    for _, dish in rows:
        enforce_dish_safety(db, profile=profile, restaurant=restaurant, dish=dish, tool_name="place_order")

    if conf.high_value and not confirm_high_value:
        log_guardrail(
            db,
            user_id=user_id,
            tool_name="place_order",
            verdict="BLOCK",
            restaurant_id=restaurant.id,
            error_code="HIGH_VALUE_CONFIRM_REQUIRED",
            details={"total": conf.total},
        )
        db.commit()
        raise GuardrailError(
            "HIGH_VALUE_CONFIRM_REQUIRED",
            f"Order total ₹{conf.total} exceeds ₹{HIGH_VALUE_THRESHOLD}. Ask the user to explicitly confirm again and call place_order with confirm_high_value=True.",
            {"total": conf.total, "threshold": HIGH_VALUE_THRESHOLD},
        )

    if conf.exceeds_budget and not confirm_over_budget:
        log_guardrail(
            db,
            user_id=user_id,
            tool_name="place_order",
            verdict="BLOCK",
            restaurant_id=restaurant.id,
            error_code="BUDGET_CONFIRM_REQUIRED",
            details={"total": conf.total, "default_budget": profile.default_budget},
        )
        db.commit()
        raise GuardrailError(
            "BUDGET_CONFIRM_REQUIRED",
            f"Order total ₹{conf.total} exceeds your saved budget of ₹{profile.default_budget}. Confirm with the user and call place_order with confirm_over_budget=True.",
            {"total": conf.total, "default_budget": profile.default_budget},
        )

    now = _utcnow()
    conf.used_at = now
    cart.status = "ordered"
    cart.updated_at = now

    order_code = f"TG-{uuid.uuid4().hex[:6].upper()}"
    order = Order(
        order_code=order_code,
        user_id=user_id,
        restaurant_id=restaurant.id,
        confirmation_id=conf.confirmation_id,
        idempotency_key=idempotency_key,
        delivery_address_snapshot=f"{profile.address}, {profile.city}",
        status="PLACED",
        items_snapshot=conf.snapshot_json,
        total=conf.total,
        eta_min=conf.eta_min,
        placed_at=now,
    )
    db.add(order)
    db.flush()
    db.add(OrderEvent(order_id=order.id, old_status=None, new_status="PLACED", reason="order_placed"))
    db.commit()
    db.refresh(order)

    return {
        "ok": True,
        "order_id": str(order.id),
        "order_code": order.order_code,
        "status": order.status,
        "restaurant": {"id": restaurant.id, "name": restaurant.name},
        "delivery_address": order.delivery_address_snapshot,
        "total": order.total,
        "eta_minutes": order.eta_min,
        "items": order.items_snapshot.get("items", []),
        "placed_at": order.placed_at.isoformat(),
    }


def _find_user_order_locked(db: Session, user_id: uuid.UUID, order_ref: str) -> Order:
    q = select(Order).where(Order.user_id == user_id)
    try:
        oid = uuid.UUID(order_ref)
        q = q.where(or_(Order.id == oid, Order.order_code == order_ref))
    except (ValueError, TypeError):
        q = q.where(Order.order_code == order_ref)

    order = db.scalars(q.with_for_update()).first()
    if not order:
        raise GuardrailError("ORDER_NOT_FOUND", f"Order '{order_ref}' not found for this user.")
    return order


# 7. TRACK ORDER
def track_order(db: Session, user_id: uuid.UUID, order_id: str) -> dict:
    order = _find_user_order_locked(db, user_id, order_id)
    _reconcile_order_status(db, order)
    db.commit()

    events = db.scalars(
        select(OrderEvent).where(OrderEvent.order_id == order.id).order_by(OrderEvent.created_at.asc())
    ).all()
    restaurant = db.get(Restaurant, order.restaurant_id)

    return {
        "ok": True,
        "order_id": str(order.id),
        "order_code": order.order_code,
        "status": order.status,
        "restaurant_name": restaurant.name if restaurant else order.restaurant_id,
        "total": order.total,
        "eta_minutes": order.eta_min,
        "delivery_address": order.delivery_address_snapshot,
        "placed_at": order.placed_at.isoformat(),
        "timeline": [
            {
                "status": ev.new_status,
                "reason": ev.reason,
                "timestamp": ev.created_at.isoformat(),
            }
            for ev in events
        ],
    }


# 8. CANCEL ORDER
def cancel_order(db: Session, user_id: uuid.UUID, order_id: str, reason: str = "user_cancel") -> dict:
    order = _find_user_order_locked(db, user_id, order_id)
    _reconcile_order_status(db, order)

    if order.status in ("OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"):
        db.commit()
        raise GuardrailError(
            "CANNOT_CANCEL",
            f"Order {order.order_code} is already '{order.status}' and cannot be cancelled.",
            {"status": order.status},
        )

    old_status = order.status
    order.status = "CANCELLED"
    db.add(OrderEvent(order_id=order.id, old_status=old_status, new_status="CANCELLED", reason=reason))
    db.commit()

    return {
        "ok": True,
        "order_id": str(order.id),
        "order_code": order.order_code,
        "previous_status": old_status,
        "status": "CANCELLED",
    }
