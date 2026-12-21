import uuid
from dataclasses import dataclass
from sqlalchemy.orm import Session
from backend.db.models import Dish, GuardrailEvent, Restaurant, UserProfile
from backend.db.seed import normalize_allergens

# Strict diet hierarchy: jain ⊂ veg ⊂ eggetarian ⊂ nonveg
DIET_RANK = {
    "jain": 0,
    "veg": 1,
    "eggetarian": 2,
    "nonveg": 3,
}


@dataclass
class GuardrailError(Exception):
    code: str
    message: str
    details: dict | None = None

    def to_dict(self) -> dict:
        return {
            "ok": False,
            "error_code": self.code,
            "message": self.message,
            "details": self.details or {},
        }


def is_dish_diet_compatible(dish: Dish, diet: str) -> bool:
    if diet == "jain":
        return bool(dish.jain_friendly and dish.veg_type == "veg")
    if diet == "veg":
        return dish.veg_type == "veg"
    if diet == "eggetarian":
        return dish.veg_type in ("veg", "egg")
    return True  # nonveg


def tighten_diet(profile_diet: str, requested_diet: str | None) -> str:
    """A search filter can only tighten (never loosen) the user's saved dietary profile."""
    if not requested_diet:
        return profile_diet
    req = requested_diet.strip().lower().replace("-", "").replace("_", "")
    if req == "vegetarian":
        req = "veg"
    if req not in DIET_RANK:
        return profile_diet
    return req if DIET_RANK[req] < DIET_RANK[profile_diet] else profile_diet


def find_allergen_overlap(dish_allergens: list[str] | None, user_allergens: list[str] | None) -> list[str]:
    """Exact normalized token matching — zero substring matching on dish names."""
    d_set = set(normalize_allergens(dish_allergens))
    u_set = set(normalize_allergens(user_allergens))
    return sorted(d_set & u_set)


def log_guardrail(
    db: Session,
    *,
    user_id: uuid.UUID,
    tool_name: str,
    verdict: str,
    dish_id: str | None = None,
    restaurant_id: str | None = None,
    error_code: str | None = None,
    details: dict | None = None,
) -> None:
    db.add(
        GuardrailEvent(
            user_id=user_id,
            tool_name=tool_name,
            dish_id=dish_id,
            restaurant_id=restaurant_id,
            verdict=verdict,
            error_code=error_code,
            details=details or {},
        )
    )


def enforce_dish_safety(
    db: Session,
    *,
    profile: UserProfile,
    restaurant: Restaurant,
    dish: Dish,
    tool_name: str,
) -> None:
    """Hard-blocks closed restaurants, diet violations, and allergen overlaps, and logs every check."""
    if not restaurant.is_open:
        log_guardrail(
            db,
            user_id=profile.user_id,
            tool_name=tool_name,
            verdict="BLOCK",
            dish_id=dish.id,
            restaurant_id=restaurant.id,
            error_code="RESTAURANT_CLOSED",
            details={"restaurant_name": restaurant.name},
        )
        db.commit()
        raise GuardrailError(
            "RESTAURANT_CLOSED",
            f"{restaurant.name} is currently closed and cannot take orders.",
            {"restaurant_id": restaurant.id},
        )

    if not is_dish_diet_compatible(dish, profile.diet):
        log_guardrail(
            db,
            user_id=profile.user_id,
            tool_name=tool_name,
            verdict="BLOCK",
            dish_id=dish.id,
            restaurant_id=restaurant.id,
            error_code="DIET_BLOCK",
            details={"user_diet": profile.diet, "dish_veg_type": dish.veg_type, "dish_jain": dish.jain_friendly},
        )
        db.commit()
        raise GuardrailError(
            "DIET_BLOCK",
            f"Cannot add '{dish.name}': incompatible with your '{profile.diet}' dietary profile.",
            {"dish_id": dish.id, "user_diet": profile.diet},
        )

    overlap = find_allergen_overlap(dish.allergens, profile.allergens)
    if overlap:
        log_guardrail(
            db,
            user_id=profile.user_id,
            tool_name=tool_name,
            verdict="BLOCK",
            dish_id=dish.id,
            restaurant_id=restaurant.id,
            error_code="ALLERGEN_BLOCK",
            details={"matched_allergens": overlap},
        )
        db.commit()
        raise GuardrailError(
            "ALLERGEN_BLOCK",
            f"Cannot add '{dish.name}': contains your allergen(s): {', '.join(overlap)}.",
            {"dish_id": dish.id, "allergens": overlap},
        )

    log_guardrail(
        db,
        user_id=profile.user_id,
        tool_name=tool_name,
        verdict="ALLOW",
        dish_id=dish.id,
        restaurant_id=restaurant.id,
    )
