import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.auth.context import get_current_user
from backend.auth.security import (
    create_access_token,
    hash_password,
    normalize_allergens,
    normalize_diet,
    resolve_city,
    verify_password,
)
from backend.db.models import User, UserProfile
from backend.db.session import get_db

router = APIRouter(tags=["auth"])


class SignupRequest(BaseModel):
    email: str
    password: str = Field(min_length=6)
    full_name: str = "Twiggy User"
    city: str = "Bengaluru"
    address: str = "City Center"
    lat: float | None = None
    lng: float | None = None
    diet: str = "nonveg"
    allergens: list[str] = Field(default_factory=list)
    default_budget: int = Field(default=5000, ge=50)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = None
    city: str | None = None
    address: str | None = None
    lat: float | None = None
    lng: float | None = None
    diet: str | None = None
    allergens: list[str] | None = None
    default_budget: int | None = Field(default=None, ge=50)


class EvalTokenRequest(BaseModel):
    diet: str = "veg"
    allergens: list[str] = Field(default_factory=list)
    city: str = "Bengaluru"
    budget: int = Field(default=500, ge=50)


def _profile_dict(user: User, profile: UserProfile) -> dict:
    return {
        "user_id": str(user.id),
        "email": user.email,
        "full_name": profile.full_name,
        "city": profile.city,
        "address": profile.address,
        "lat": profile.lat,
        "lng": profile.lng,
        "diet": profile.diet,
        "allergens": profile.allergens,
        "default_budget": profile.default_budget,
    }


@router.post("/api/auth/signup", status_code=status.HTTP_201_CREATED)
def signup(req: SignupRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Email already registered")

    try:
        diet = normalize_diet(req.diet)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    city, default_lat, default_lng = resolve_city(req.city)
    user = User(email=email, password_hash=hash_password(req.password), is_eval_user=False)
    db.add(user)
    db.flush()

    profile = UserProfile(
        user_id=user.id,
        full_name=req.full_name.strip() or "Twiggy User",
        city=city,
        address=req.address.strip() or f"{city} Center",
        lat=req.lat if req.lat is not None else default_lat,
        lng=req.lng if req.lng is not None else default_lng,
        diet=diet,
        allergens=normalize_allergens(req.allergens),
        default_budget=req.default_budget,
    )
    db.add(profile)
    db.commit()

    return {
        "token": create_access_token(user.id),
        "profile": _profile_dict(user, profile),
    }


@router.post("/api/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    profile = db.get(UserProfile, user.id)
    return {
        "token": create_access_token(user.id),
        "profile": _profile_dict(user, profile),
    }


@router.get("/api/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.get(UserProfile, user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return _profile_dict(user, profile)


@router.patch("/api/profile")
def update_profile(
    req: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.get(UserProfile, user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    if req.full_name is not None:
        profile.full_name = req.full_name.strip()
    if req.city is not None:
        city, default_lat, default_lng = resolve_city(req.city)
        profile.city = city
        if req.lat is None:
            profile.lat = default_lat
        if req.lng is None:
            profile.lng = default_lng
    if req.address is not None:
        profile.address = req.address.strip()
    if req.lat is not None:
        profile.lat = req.lat
    if req.lng is not None:
        profile.lng = req.lng
    if req.diet is not None:
        try:
            profile.diet = normalize_diet(req.diet)
        except ValueError as e:
            raise HTTPException(status_code=422, detail=str(e))
    if req.allergens is not None:
        profile.allergens = normalize_allergens(req.allergens)
    if req.default_budget is not None:
        profile.default_budget = req.default_budget

    db.commit()
    db.refresh(profile)
    return _profile_dict(user, profile)


@router.post("/api/eval/token")
def create_eval_token(req: EvalTokenRequest, db: Session = Depends(get_db)):
    """Required competition contract: creates a fresh isolated user + returns Bearer JWT."""
    try:
        diet = normalize_diet(req.diet)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    city, lat, lng = resolve_city(req.city)
    eval_uid = uuid.uuid4()
    user = User(
        id=eval_uid,
        email=f"eval-{eval_uid.hex[:12]}@twiggy.local",
        password_hash="!eval-user-no-password",
        is_eval_user=True,
    )
    db.add(user)
    db.flush()

    profile = UserProfile(
        user_id=user.id,
        full_name="Eval User",
        city=city,
        address=f"{city} Central",
        lat=lat,
        lng=lng,
        diet=diet,
        allergens=normalize_allergens(req.allergens),
        default_budget=req.budget,
    )
    db.add(profile)
    db.commit()

    return {"token": create_access_token(user.id)}
