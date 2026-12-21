from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from backend.api.routes import router as commerce_router
from backend.auth.routes import router as auth_router
from backend.db.models import Dish, Restaurant
from backend.db.session import get_db

app = FastAPI(title="Twiggy Genie API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(commerce_router)


@app.get("/health")
def health(db: Session = Depends(get_db)):
    restaurants = db.scalar(select(func.count()).select_from(Restaurant)) or 0
    dishes = db.scalar(select(func.count()).select_from(Dish)) or 0
    return {
        "status": "ok",
        "restaurants": restaurants,
        "dishes": dishes,
    }
