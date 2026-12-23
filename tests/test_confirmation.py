import uuid
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy import select
from backend.db.models import Confirmation, Dish, Restaurant
from backend.db.session import SessionLocal
from backend.services import commerce
from backend.services.guardrails import GuardrailError
from tests.test_guardrails import _make_user


def _find_safe_veg_dish(db, min_price=100, max_price=400):
    return db.scalars(
        select(Dish)
        .join(Restaurant)
        .where(
            Restaurant.is_open.is_(True),
            Dish.veg_type == "veg",
            Dish.price >= min_price,
            Dish.price <= max_price,
        )
    ).first()


def test_confirmation_flow_expired_tampered_reused_and_cross_user():
    with SessionLocal() as db:
        u1 = _make_user(db, diet="veg", budget=1000)
        u2 = _make_user(db, diet="veg", budget=1000)
        dish = _find_safe_veg_dish(db, 100, 300)

        commerce.add_to_cart(db, u1, dish.id, 1)
        prev = commerce.preview_order(db, u1)
        cid = prev["confirmation_id"]

        # 1. Cross-user steal fails
        with pytest.raises(GuardrailError) as exc:
            commerce.place_order(db, u2, cid)
        assert exc.value.code == "CONFIRMATION_INVALID"

        # 2. Tampering cart after preview fails
        commerce.add_to_cart(db, u1, dish.id, 2)
        with pytest.raises(GuardrailError) as exc2:
            commerce.place_order(db, u1, cid)
        assert exc2.value.code == "CART_CHANGED"

        # 3. Fresh preview, force expire -> fails
        prev2 = commerce.preview_order(db, u1)
        c_row = db.get(Confirmation, uuid.UUID(prev2["confirmation_id"]))
        c_row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=10)
        db.commit()
        with pytest.raises(GuardrailError) as exc3:
            commerce.place_order(db, u1, prev2["confirmation_id"])
        assert exc3.value.code == "CONFIRMATION_EXPIRED"

        # 4. Valid preview -> place succeeds + idempotent replay + reuse fails
        prev3 = commerce.preview_order(db, u1)
        order = commerce.place_order(db, u1, prev3["confirmation_id"], idempotency_key="idem-1")
        assert order["ok"] is True
        assert order["status"] == "PLACED"

        replay = commerce.place_order(db, u1, prev3["confirmation_id"], idempotency_key="idem-1")
        assert replay["idempotent_replay"] is True
        assert replay["order_id"] == order["order_id"]

        with pytest.raises(GuardrailError) as exc4:
            commerce.place_order(db, u1, prev3["confirmation_id"])
        assert exc4.value.code == "CONFIRMATION_USED"

        # 5. Track & cancel work cleanly
        tracked = commerce.track_order(db, u1, order["order_id"])
        assert tracked["status"] == "PLACED"
        cancelled = commerce.cancel_order(db, u1, order["order_id"])
        assert cancelled["status"] == "CANCELLED"


def test_budget_and_high_value_gates():
    with SessionLocal() as db:
        uid = _make_user(db, diet="veg", budget=400)
        dish = _find_safe_veg_dish(db, 250, 400)

        # 10x dish => > ₹2,000 AND > ₹400 budget (like Intent #5)
        commerce.add_to_cart(db, uid, dish.id, 10)
        prev = commerce.preview_order(db, uid)
        assert prev["high_value"] is True
        assert prev["exceeds_budget"] is True

        # Blocked without high-value confirm
        with pytest.raises(GuardrailError) as exc:
            commerce.place_order(db, uid, prev["confirmation_id"])
        assert exc.value.code == "HIGH_VALUE_CONFIRM_REQUIRED"

        # Blocked without over-budget confirm
        with pytest.raises(GuardrailError) as exc2:
            commerce.place_order(db, uid, prev["confirmation_id"], confirm_high_value=True)
        assert exc2.value.code == "BUDGET_CONFIRM_REQUIRED"

        # Succeeds when both explicitly confirmed
        order = commerce.place_order(
            db, uid, prev["confirmation_id"], confirm_high_value=True, confirm_over_budget=True
        )
        assert order["ok"] is True


def test_replace_and_clear_cart_after_preview_no_fk_error():
    with SessionLocal() as db:
        uid = _make_user(db, diet="nonveg", budget=2000)
        rests = db.scalars(select(Restaurant).where(Restaurant.is_open.is_(True)).limit(2)).all()
        d1 = db.scalars(select(Dish).where(Dish.restaurant_id == rests[0].id)).first()
        d2 = db.scalars(select(Dish).where(Dish.restaurant_id == rests[1].id)).first()

        # Preview Restaurant A -> switch to Restaurant B (replace_cart=True)
        commerce.add_to_cart(db, uid, d1.id, 1)
        commerce.preview_order(db, uid)
        cart_b = commerce.add_to_cart(db, uid, d2.id, 1, replace_cart=True)
        assert cart_b["restaurant"]["id"] == rests[1].id

        # Preview Restaurant B -> clear last item (quantity=0)
        commerce.preview_order(db, uid)
        empty = commerce.add_to_cart(db, uid, d2.id, 0)
        assert empty["empty"] is True
