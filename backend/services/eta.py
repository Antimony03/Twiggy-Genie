import math
from datetime import datetime, timezone, timedelta

IST = timezone(timedelta(hours=5, minutes=30))


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def compute_eta_minutes(
    prep_minutes: int,
    user_lat: float,
    user_lng: float,
    rest_lat: float,
    rest_lng: float,
) -> int:
    """ETA = prep_minutes + distance-based travel time (~3 min/km, min 5 min travel)."""
    dist_km = haversine_km(user_lat, user_lng, rest_lat, rest_lng)
    travel_min = max(5, round(dist_km * 3.0))
    return int(prep_minutes) + travel_min


def is_within_open_hours(open_hours: str, now_ist: datetime | None = None) -> bool:
    """Handles both standard (10:00-23:00) and midnight wrap-around (18:00-02:00) hours."""
    try:
        start_s, end_s = open_hours.strip().split("-")
        sh, sm = map(int, start_s.split(":"))
        eh, em = map(int, end_s.split(":"))
    except ValueError:
        return True

    now = now_ist or datetime.now(IST)
    cur = now.hour * 60 + now.minute
    start = sh * 60 + sm
    end = eh * 60 + em

    if start <= end:
        return start <= cur <= end
    return cur >= start or cur <= end
