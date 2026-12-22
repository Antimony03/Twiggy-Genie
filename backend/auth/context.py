import uuid
from contextvars import ContextVar
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from backend.auth.security import decode_access_token
from backend.db.models import User
from backend.db.session import get_db

current_user_id_ctx: ContextVar[uuid.UUID | None] = ContextVar("current_user_id", default=None)

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user_id_from_ctx() -> uuid.UUID:
    uid = current_user_id_ctx.get()
    if uid is None:
        raise PermissionError("Unauthenticated MCP request: missing user context.")
    return uid


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if creds is None or creds.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Bearer token")
    try:
        user_id = decode_access_token(creds.credentials)
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def get_optional_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if creds is None or creds.scheme.lower() != "bearer":
        return None
    try:
        user_id = decode_access_token(creds.credentials)
    except (jwt.PyJWTError, ValueError):
        return None
    return db.get(User, user_id)
