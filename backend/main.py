from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from backend.agent.routes import router as agent_router
from backend.api.routes import router as commerce_router
from backend.auth.routes import router as auth_router
from backend.db.models import Dish, Restaurant
from backend.db.session import get_db
from backend.mcp_server.middleware import MCPDispatchAuthMiddleware
from backend.mcp_server.server import MCP_TOOL_FUNCTIONS, mcp

mcp_http_app = mcp.streamable_http_app()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Twiggy Genie API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Mcp-Session-Id"],
)

app.add_middleware(MCPDispatchAuthMiddleware, mcp_asgi_app=mcp_http_app)

app.include_router(auth_router)
app.include_router(commerce_router)
app.include_router(agent_router)


@app.get("/health")
def health(db: Session = Depends(get_db)):
    restaurants = db.scalar(select(func.count()).select_from(Restaurant)) or 0
    dishes = db.scalar(select(func.count()).select_from(Dish)) or 0
    return {
        "status": "ok",
        "restaurants": restaurants,
        "dishes": dishes,
        "mcp_tools": list(MCP_TOOL_FUNCTIONS.keys()),
    }


FRONTEND_DIST = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
