import uuid
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from backend.config import settings
from backend.db.seed import normalize_allergens

CITY_CENTROIDS: dict[str, tuple[str, float, float]] = {
    "bengaluru": ("Bengaluru", 12.96801, 77.58710),
    "bangalore": ("Bengaluru", 12.96801, 77.58710),
    "chennai": ("Chennai", 13.06893, 80.27467),
    "delhi": ("Delhi", 28.62248, 77.21457),
    "new delhi": ("Delhi", 28.62248, 77.21457),
    "hyderabad": ("Hyderabad", 17.38923, 78.48036),
    "mumbai": ("Mumbai", 19.05897, 72.87822),
    "pune": ("Pune", 18.51159, 73.87447),
}

DIET_ALIASES: dict[str, str] = {
    "veg": "veg",
    "vegetarian": "veg",
    "jain": "jain",
    "eggetarian": "eggetarian",
    "egg": "eggetarian",
    "nonveg": "nonveg",
    "non-veg": "nonveg",
    "non_veg": "nonveg",
    "non veg": "nonveg",
}


def normalize_diet(raw: str) -> str:
    key = (raw or "veg").strip().lower()
    if key not in DIET_ALIASES:
        raise ValueError(f"Unsupported diet '{raw}'. Allowed: veg, jain, eggetarian, nonveg.")
    return DIET_ALIASES[key]


def resolve_city(raw_city: str) -> tuple[str, float, float]:
    key = (raw_city or "Bengaluru").strip().lower()
    if key in CITY_CENTROIDS:
        return CITY_CENTROIDS[key]
    return ("Bengaluru", 12.96801, 77.58710)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash or password_hash.startswith("!"):
        return False
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def create_access_token(user_id: uuid.UUID) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.jwt_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> uuid.UUID:
    payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    sub = payload.get("sub")
    if not sub:
        raise jwt.InvalidTokenError("Missing sub claim")
    return uuid.UUID(sub)


__all__ = [
    "normalize_diet",
    "normalize_allergens",
    "resolve_city",
    "hash_password",
    "verify_password",
    "create_access_token",
    "decode_access_token",
]
