import json
import jwt
from starlette.types import ASGIApp, Receive, Scope, Send
from backend.auth.context import current_user_id_ctx
from backend.auth.security import decode_access_token
from backend.db.models import User
from backend.db.session import SessionLocal


async def _send_json_error(send: Send, status_code: int, detail: str) -> None:
    body = json.dumps({"error": detail}).encode("utf-8")
    await send(
        {
            "type": "http.response.start",
            "status": status_code,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode("ascii")),
                (b"access-control-allow-origin", b"*"),
                (b"access-control-allow-headers", b"*"),
                (b"access-control-allow-methods", b"GET, POST, DELETE, OPTIONS"),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})


class MCPDispatchAuthMiddleware:
    """Intercepts /mcp and /mcp/ directly (no 307 redirect), verifies Bearer JWT, and binds ContextVar."""

    def __init__(self, app: ASGIApp, mcp_asgi_app: ASGIApp) -> None:
        self.app = app
        self.mcp_asgi_app = mcp_asgi_app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        if path not in ("/mcp", "/mcp/"):
            await self.app(scope, receive, send)
            return

        # Allow CORS preflight for browser-based MCP clients (e.g. MCP Inspector)
        if scope.get("method") == "OPTIONS":
            await send(
                {
                    "type": "http.response.start",
                    "status": 204,
                    "headers": [
                        (b"access-control-allow-origin", b"*"),
                        (b"access-control-allow-methods", b"GET, POST, DELETE, OPTIONS"),
                        (b"access-control-allow-headers", b"Authorization, Content-Type, Accept, Mcp-Session-Id"),
                        (b"access-control-expose-headers", b"Mcp-Session-Id"),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": b""})
            return

        headers = {k.lower(): v for k, v in scope.get("headers", [])}
        auth_raw = headers.get(b"authorization", b"").decode("latin-1").strip()
        if not auth_raw.lower().startswith("bearer "):
            await _send_json_error(send, 401, "Missing Authorization: Bearer <token> header for /mcp")
            return

        token_str = auth_raw[7:].strip()
        try:
            user_id = decode_access_token(token_str)
        except (jwt.PyJWTError, ValueError):
            await _send_json_error(send, 401, "Invalid or expired Bearer token")
            return

        with SessionLocal() as db:
            if db.get(User, user_id) is None:
                await _send_json_error(send, 401, "User not found for Bearer token")
                return

        # Normalize path to "/" for FastMCP's streamable_http_path="/"
        mcp_scope = dict(scope)
        mcp_scope["path"] = "/"
        mcp_scope["raw_path"] = b"/"

        ctx_token = current_user_id_ctx.set(user_id)
        try:
            await self.mcp_asgi_app(mcp_scope, receive, send)
        finally:
            current_user_id_ctx.reset(ctx_token)
