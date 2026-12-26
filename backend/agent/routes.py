import asyncio
import json
import uuid
import jwt
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.agent.graph import run_genie_turn
from backend.auth.context import get_current_user
from backend.auth.security import decode_access_token
from backend.db.models import ChatMessage, User
from backend.db.session import SessionLocal, get_db
from backend.services import commerce
from backend.services.guardrails import GuardrailError

router = APIRouter(tags=["agent"])


class ChatRequest(BaseModel):
    message: str
    thread_id: str | None = None


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/api/chat")
def chat_sync(
    req: ChatRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tid = uuid.UUID(req.thread_id) if req.thread_id else uuid.uuid4()
    result = run_genie_turn(db, user.id, tid, req.message)
    return {"thread_id": str(tid), **result}


@router.post("/api/chat/stream")
async def chat_stream(
    req: ChatRequest,
    user: User = Depends(get_current_user),
):
    """Real-time SSE endpoint streaming live status, MCP tool traces (G1), cart updates, previews, and reply chunks."""
    tid = uuid.UUID(req.thread_id) if req.thread_id else uuid.uuid4()

    async def event_gen():
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[tuple[str, dict] | None] = asyncio.Queue()

        def emit(event: str, data: dict) -> None:
            loop.call_soon_threadsafe(queue.put_nowait, (event, data))

        def _exec():
            try:
                with SessionLocal() as db:
                    res = run_genie_turn(db, user.id, tid, req.message, on_event=emit)
                emit("_complete", res)
            except Exception as e:
                emit("error", {"message": str(e)})
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        worker = asyncio.create_task(asyncio.to_thread(_exec))
        result = None
        emitted_tools = 0

        try:
            while True:
                item = await queue.get()
                if item is None:
                    break
                ev, data = item
                if ev == "_complete":
                    result = data
                    continue
                if ev == "tool_call":
                    emitted_tools += 1
                yield _sse(ev, data)
        finally:
            await worker

        if not result:
            return

        if emitted_tools == 0:
            for tc in result.get("tool_trace") or []:
                yield _sse(
                    "tool_call",
                    {
                        "tool": tc["tool"],
                        "args": tc["args"],
                        "ok": tc["ok"],
                        "error_code": tc.get("error_code"),
                        "ms": tc["ms"],
                        "summary": tc.get("summary") or ("Order placed" if tc.get("ok") else (tc.get("error_code") or "")),
                    },
                )

        if result.get("cart"):
            yield _sse("cart_update", result["cart"])
        if result.get("preview"):
            yield _sse("preview_ready", result["preview"])
        if result.get("recommendations"):
            yield _sse("recommendations", {"items": result["recommendations"]})
        if result.get("order"):
            yield _sse("order_placed", result["order"])

        words = (result.get("reply") or "").split(" ")
        for i in range(0, len(words), 4):
            chunk = " ".join(words[i : i + 4]) + (" " if i + 4 < len(words) else "")
            yield _sse("token", {"text": chunk})
            await asyncio.sleep(0.012)

        yield _sse(
            "done",
            {
                "thread_id": str(tid),
                "awaiting_confirmation": result["awaiting_confirmation"],
                "awaiting_high_value_confirm": result["awaiting_high_value_confirm"],
                "latency_ms": result["latency_ms"],
                "tokens_in": result["tokens_in"],
                "tokens_out": result["tokens_out"],
            },
        )

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@router.get("/api/chat/history")
def chat_history(
    thread_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tid = uuid.UUID(thread_id)
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.user_id == user.id, ChatMessage.thread_id == tid)
        .order_by(ChatMessage.created_at.asc())
    ).all()
    return {
        "thread_id": str(tid),
        "messages": [
            {
                "role": r.role,
                "content": r.content,
                "tool_calls": r.tool_calls,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.get("/api/orders/{order_id}/stream")
async def stream_order_status(
    order_id: str,
    token: str = Query(..., description="Bearer JWT passed as query param for EventSource"),
):
    """G3: Live SSE order tracking stream backed by the timestamp-derived order simulator."""
    try:
        user_id = decode_access_token(token)
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token")

    async def tracker():
        last_status = None
        for _ in range(40):  # up to ~120s
            def _poll():
                with SessionLocal() as db:
                    return commerce.track_order(db, user_id, order_id)

            try:
                data = await asyncio.to_thread(_poll)
            except GuardrailError as e:
                yield _sse("error", e.to_dict())
                return

            if data["status"] != last_status:
                last_status = data["status"]
                yield _sse("order_status", data)

            if data["status"] in ("DELIVERED", "CANCELLED"):
                return
            await asyncio.sleep(3)

    return StreamingResponse(tracker(), media_type="text/event-stream")
