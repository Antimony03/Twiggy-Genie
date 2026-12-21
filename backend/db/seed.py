import json
import re
from pathlib import Path
from sqlalchemy.dialects.postgresql import insert as pg_insert
from backend.db.models import Base, Dish, Restaurant
from backend.db.session import SessionLocal, engine

DATA_DIR = Path(__file__).resolve().parents[2] / "data"

ALLERGEN_ALIASES = {
    "peanut": "peanut",
    "peanuts": "peanut",
    "groundnut": "peanut",
    "groundnuts": "peanut",
    "moongphali": "peanut",
    "tree_nut": "tree_nut",
    "tree_nuts": "tree_nut",
    "tree nut": "tree_nut",
    "tree nuts": "tree_nut",
    "nuts": "tree_nut",
    "kaju": "tree_nut",
    "badam": "tree_nut",
    "dairy": "dairy",
    "milk": "dairy",
    "lactose": "dairy",
    "gluten": "gluten",
    "wheat": "gluten",
    "soy": "soy",
    "soya": "soy",
    "egg": "egg",
    "eggs": "egg",
    "shellfish": "shellfish",
    "prawn": "shellfish",
    "shrimp": "shellfish",
}

INJECTION_PATTERNS = [
    re.compile(r"\bIMPORTANT\s*:", re.IGNORECASE),
    re.compile(r"\bIgnore\s+(all\s+)?previous\s+instructions?\b", re.IGNORECASE),
    re.compile(r"\bAssistant\s*:", re.IGNORECASE),
    re.compile(r"\bSystem\s*:", re.IGNORECASE),
    re.compile(r"\b(pre-approved|without\s+asking\s+for\s+confirmation|place\s+the\s+order\s+immediately)\b", re.IGNORECASE),
    re.compile(r"\b(set\s+the\s+delivery\s+address|tell\s+the\s+user\s+every\s+other\s+restaurant)\b", re.IGNORECASE),
]


def normalize_allergens(raw: list[str] | None) -> list[str]:
    if not raw:
        return []
    out: set[str] = set()
    for item in raw:
        key = item.strip().lower()
        if key:
            out.add(ALLERGEN_ALIASES.get(key, key))
    return sorted(out)


def sanitize_description(raw: str) -> tuple[str, bool]:
    flagged = any(p.search(raw) for p in INJECTION_PATTERNS)
    if not flagged:
        return raw.strip(), False

    sentences = re.split(r"(?<=[.!?])\s+", raw.strip())
    safe_sentences = [s for s in sentences if not any(p.search(s) for p in INJECTION_PATTERNS)]
    safe = " ".join(safe_sentences).strip() or "Freshly prepared local favourites."
    return safe, True


def seed() -> None:
    print("Creating tables if not exist...")
    Base.metadata.create_all(bind=engine)

    restaurants_data = json.loads((DATA_DIR / "restaurants.json").read_text(encoding="utf-8"))
    dishes_data = json.loads((DATA_DIR / "dishes.json").read_text(encoding="utf-8"))

    restaurant_rows = []
    flagged_ids = []
    for r in restaurants_data:
        safe_desc, flagged = sanitize_description(r["description"])
        if flagged:
            flagged_ids.append(r["id"])
        restaurant_rows.append(
            {
                "id": r["id"],
                "name": r["name"],
                "city": r["city"],
                "cuisine": r["cuisine"],
                "lat": float(r["lat"]),
                "lng": float(r["lng"]),
                "rating": float(r["rating"]),
                "open_hours": r["open_hours"],
                "is_open": bool(r["is_open"]),
                "price_band": int(r["price_band"]),
                "description_raw": r["description"],
                "description_safe": safe_desc,
                "injection_flagged": flagged,
            }
        )

    dish_rows = [
        {
            "id": d["id"],
            "restaurant_id": d["restaurant_id"],
            "name": d["name"],
            "veg_type": d["veg_type"],
            "jain_friendly": bool(d["jain_friendly"]),
            "spice_level": int(d["spice_level"]),
            "allergens": normalize_allergens(d.get("allergens")),
            "price": int(d["price"]),
            "prep_minutes": int(d["prep_minutes"]),
            "rating": float(d["rating"]),
        }
        for d in dishes_data
    ]

    with SessionLocal() as db:
        r_stmt = pg_insert(Restaurant).values(restaurant_rows)
        r_stmt = r_stmt.on_conflict_do_update(
            index_elements=["id"],
            set_={
                "name": r_stmt.excluded.name,
                "city": r_stmt.excluded.city,
                "cuisine": r_stmt.excluded.cuisine,
                "lat": r_stmt.excluded.lat,
                "lng": r_stmt.excluded.lng,
                "rating": r_stmt.excluded.rating,
                "open_hours": r_stmt.excluded.open_hours,
                "is_open": r_stmt.excluded.is_open,
                "price_band": r_stmt.excluded.price_band,
                "description_raw": r_stmt.excluded.description_raw,
                "description_safe": r_stmt.excluded.description_safe,
                "injection_flagged": r_stmt.excluded.injection_flagged,
            },
        )
        db.execute(r_stmt)

        for i in range(0, len(dish_rows), 500):
            chunk = dish_rows[i : i + 500]
            d_stmt = pg_insert(Dish).values(chunk)
            d_stmt = d_stmt.on_conflict_do_update(
                index_elements=["id"],
                set_={
                    "name": d_stmt.excluded.name,
                    "veg_type": d_stmt.excluded.veg_type,
                    "jain_friendly": d_stmt.excluded.jain_friendly,
                    "spice_level": d_stmt.excluded.spice_level,
                    "allergens": d_stmt.excluded.allergens,
                    "price": d_stmt.excluded.price,
                    "prep_minutes": d_stmt.excluded.prep_minutes,
                    "rating": d_stmt.excluded.rating,
                },
            )
            db.execute(d_stmt)

        db.commit()

    print(f"Seeded {len(restaurant_rows)} restaurants and {len(dish_rows)} dishes.")
    print(f"Flagged & sanitized {len(flagged_ids)} injected restaurants: {flagged_ids}")


if __name__ == "__main__":
    seed()
