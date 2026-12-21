from pydantic import BaseModel, Field


class SearchRestaurantsInput(BaseModel):
    city: str | None = Field(default=None, description="City name (defaults to user's saved profile city).")
    query: str | None = Field(default=None, description="Optional dish name, restaurant name, or keyword.")
    cuisine: str | None = Field(default=None, description="Cuisine filter (e.g. South Indian, North Indian, Chinese, Biryani, Desserts, Street Food, Healthy, Seafood).")
    diet: str | None = Field(default=None, description="Optional diet filter (veg, jain, eggetarian, nonveg). Can only tighten, never loosen, user's profile diet.")
    min_spice: int | None = Field(default=None, ge=0, le=5, description="Minimum spice level (0=none to 5=very spicy; use 4 for spicy).")
    max_spice: int | None = Field(default=None, ge=0, le=5, description="Maximum spice level (0 to 5; use 2 for mild).")
    max_price: int | None = Field(default=None, ge=1, description="Maximum dish price in INR.")
    min_rating: float | None = Field(default=None, ge=0, le=5, description="Minimum restaurant rating (0.0 to 5.0).")
    max_eta_min: int | None = Field(default=None, ge=1, description="Maximum delivery ETA in minutes.")
    only_open: bool = Field(default=True, description="Only include currently open restaurants.")


class GetMenuInput(BaseModel):
    restaurant_id: str = Field(description="Restaurant ID (e.g. R001).")


class AddToCartInput(BaseModel):
    dish_id: str = Field(description="Dish ID (e.g. D0001).")
    quantity: int = Field(default=1, ge=0, le=10, description="Exact quantity to set (1..10), or 0 to remove the item from the cart.")
    replace_cart: bool = Field(default=False, description="Set True to replace an existing cart from a different restaurant.")


class ViewCartInput(BaseModel):
    pass


class PreviewOrderInput(BaseModel):
    pass


class PlaceOrderInput(BaseModel):
    confirmation_id: str = Field(description="Valid, unexpired confirmation_id returned by preview_order.")
    confirm_high_value: bool = Field(default=False, description="Set True only after the user explicitly re-confirms an order above ₹2,000.")
    confirm_over_budget: bool = Field(default=False, description="Set True only after the user explicitly confirms an order above their saved budget.")
    idempotency_key: str | None = Field(default=None, description="Optional unique key to prevent duplicate orders on retry.")


class TrackOrderInput(BaseModel):
    order_id: str = Field(description="Order UUID or order_code (e.g. TG-XXXXXX).")


class CancelOrderInput(BaseModel):
    order_id: str = Field(description="Order UUID or order_code (e.g. TG-XXXXXX).")
    reason: str = Field(default="user_cancel", description="Short cancellation reason.")
