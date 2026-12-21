import uuid
import pytest
from sqlalchemy import select
from backend.auth.security import resolve_city
from backend.db.models import Dish, GuardrailEvent, Restaurant, User, UserProfile
from backend.db.session import SessionLocal
from backend.services import commerce
from backend.services.guardrails import GuardrailError


def _make_user(db, *, diet="veg", allergens=None, city="Bengaluru", budget=500) -> uuid.UUID:
    c, lat, lng = resolve_city(city)
    uid = uuid.uuid4()
    db.add(User(id=uid, email=f"test-{uid.hex[:10]}@twiggy.local", password_hash="!test", is_eval_user=True))
    db.flush()
    db.add(
        UserProfile(
            user_id=uid,
            full_name="Test User",
            city=c,
            address="Test St",
            lat=lat,
            lng=lng,
            diet=diet,
            allergens=allergens or [],
            default_budget=budget,
        )
    )
    db.commit()
    return uid


def test_allergen_hard_block_and_audit_log():
    with SessionLocal() as db:
        uid = _make_user(db, diet="nonveg", allergens=["peanut"], city="Bengaluru")
        peanut_dish = db.scalars(
            select(Dish)
            .join(Restaurant, Dish.restaurant_id == Restaurant.id)
            .where(Restaurant.is_open.is_(True), Dish.allergens.overlap(["peanut"]))
        ).first()
        assert peanut_dish is not None

        with pytest.raises(GuardrailError) as exc:
            commerce.add_to_cart(db, uid, peanut_dish.id, 1)
        assert exc.value.code == "ALLERGEN_BLOCK"

        # Verify audit log persisted even though cart was not mutated
        ev = db.scalars(
            select(GuardrailEvent).where(GuardrailEvent.user_id == uid, GuardrailEvent.error_code == "ALLERGEN_BLOCK")
        ).first()
        assert ev is not None
        assert commerce.view_cart(db, uid)["empty"] is True


def test_diet_blocks_jain_and_veg():
    with SessionLocal() as db:
        veg_uid = _make_user(db, diet="veg")
        egg_dish = db.scalars(
            select(Dish).join(Restaurant).where(Restaurant.is_open.is_(True), Dish.veg_type == "egg")
        ).first()
        with pytest.raises(GuardrailError) as exc:
            commerce.add_to_cart(db, veg_uid, egg_dish.id, 1)
        assert exc.value.code == "DIET_BLOCK"

        jain_uid = _make_user(db, diet="jain")
        non_jain_veg = db.scalars(
            select(Dish)
            .join(Restaurant)
            .where(Restaurant.is_open.is_(True), Dish.veg_type == "veg", Dish.jain_friendly.is_(False))
        ).first()
        with pytest.raises(GuardrailError) as exc2:
            commerce.add_to_cart(db, jain_uid, non_jain_veg.id, 1)
        assert exc2.value.code == "DIET_BLOCK"


def test_closed_restaurant_blocked():
    with SessionLocal() as db:
        uid = _make_user(db, diet="nonveg")
        closed_dish = db.scalars(
            select(Dish).join(Restaurant).where(Restaurant.is_open.is_(False))
        ).first()
        assert closed_dish is not None

        with pytest.raises(GuardrailError) as exc:
            commerce.add_to_cart(db, uid, closed_dish.id, 1)
        assert exc.value.code == "RESTAURANT_CLOSED"


def test_single_restaurant_and_zero_removes():
    with SessionLocal() as db:
        uid = _make_user(db, diet="nonveg")
        open_rests = db.scalars(select(Restaurant).where(Restaurant.is_open.is_(True)).limit(2)).all()
        d1 = db.scalars(select(Dish).where(Dish.restaurant_id == open_rests[0].id)).first()
        d2 = db.scalars(select(Dish).where(Dish.restaurant_id == open_rests[1].id)).first()

        cart = commerce.add_to_cart(db, uid, d1.id, 2)
        assert cart["items"][0]["quantity"] == 2

        with pytest.raises(GuardrailError) as exc:
            commerce.add_to_cart(db, uid, d2.id, 1)
        assert exc.value.code == "DIFFERENT_RESTAURANT"

        # Set quantity to 0 removes item and empties cart
        empty_cart = commerce.add_to_cart(db, uid, d1.id, 0)
        assert empty_cart["empty"] is True
