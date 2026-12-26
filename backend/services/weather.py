import time
import httpx

CITY_COORDS: dict[str, tuple[float, float]] = {
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "pune": (18.5204, 73.8567),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "kolkata": (22.5726, 88.3639),
    "jaipur": (26.9124, 75.7873),
    "ahmedabad": (23.0225, 72.5714),
    "bhubaneswar": (20.2961, 85.8245),
    "kochi": (9.9312, 76.2673),
    "chandigarh": (30.7333, 76.7794),
    "gurugram": (28.4595, 77.0266),
    "noida": (28.5355, 77.3910),
}

_CACHE: dict[str, tuple[float, dict]] = {}
_TTL_SECONDS = 900  # 15 minutes


def _classify(temp_c: float, code: int) -> tuple[str, str, str]:
    if code in (51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99):
        return (
            "Rainy",
            "🌧️",
            "Rainy weather — great for hot chai, pakoras, samosas, soups, or steaming biryani/curries if asked for suggestions.",
        )
    if temp_c >= 32:
        return (
            "Hot",
            "☀️",
            "Hot outside — mention cooling drinks, curd rice, raita, or lighter meals if asked for suggestions.",
        )
    if temp_c <= 20:
        return (
            "Cool",
            "🌤️",
            "Cool weather — comforting hot curries, dal, crispy dosas, or warm desserts fit nicely if asked for suggestions.",
        )
    if code in (0, 1):
        return ("Clear", "☀️", "Pleasant clear weather — open to any craving.")
    return ("Cloudy", "⛅", "Mild weather — great for comfort food or quick bites.")


def get_city_weather(city: str | None) -> dict | None:
    if not city:
        return None
    key = city.strip().lower()
    coords = CITY_COORDS.get(key)
    if not coords:
        return None

    now = time.time()
    cached = _CACHE.get(key)
    if cached and (now - cached[0]) < _TTL_SECONDS:
        return cached[1]

    lat, lon = coords
    try:
        resp = httpx.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,weather_code",
                "timezone": "Asia/Kolkata",
            },
            timeout=1.5,
        )
        resp.raise_for_status()
        cur = resp.json().get("current") or {}
        temp_c = float(cur.get("temperature_2m", 25.0))
        code = int(cur.get("weather_code", 0))
    except Exception:
        return cached[1] if cached else None

    condition, emoji, hint = _classify(temp_c, code)
    data = {
        "city": city,
        "temp_c": round(temp_c),
        "condition": condition,
        "emoji": emoji,
        "hint": hint,
    }
    _CACHE[key] = (now, data)
    return data
