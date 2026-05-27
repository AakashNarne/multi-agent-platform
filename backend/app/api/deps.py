from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Header, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_session
from app.core.errors import AppError


async def require_api_key(authorization: Annotated[str | None, Header()] = None) -> None:
    expected = settings.api_key
    if not authorization or not authorization.lower().startswith("bearer "):
        raise AppError(
            code="missing_token",
            detail="Authorization bearer token required",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    token = authorization.split(" ", 1)[1]
    if token != expected:
        raise AppError(
            code="invalid_token",
            detail="Invalid API key",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


async def db_session() -> AsyncIterator[AsyncSession]:
    async for session in get_session():
        yield session


SessionDep = Annotated[AsyncSession, Depends(db_session)]
AuthDep = Depends(require_api_key)
