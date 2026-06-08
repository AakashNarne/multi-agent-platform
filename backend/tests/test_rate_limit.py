from __future__ import annotations

import pytest
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from httpx import ASGITransport, AsyncClient
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.core.rate_limit import limiter


def _make_app(limit: str = "2/minute") -> FastAPI:
    """Minimal app with a single rate-limited endpoint for testing."""
    app = FastAPI()
    app.state.limiter = limiter

    @app.exception_handler(RateLimitExceeded)
    async def _handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            content={"detail": "too many requests", "code": "rate_limited"},
        )

    app.add_middleware(SlowAPIMiddleware)

    @app.get("/probe")
    @limiter.limit(limit)  # type: ignore[misc]
    async def _probe(request: Request) -> dict[str, str]:
        return {"ok": "true"}

    return app


@pytest.fixture(autouse=True)
def _reset_limiter() -> None:
    # Clear in-memory rate-limit counters between tests.
    storage = limiter._storage  # type: ignore[attr-defined]
    if hasattr(storage, "reset"):
        storage.reset()


async def test_under_limit_returns_200() -> None:
    app = _make_app("3/minute")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/probe")
        assert r.status_code == 200


async def test_rate_limit_exceeded_returns_429() -> None:
    app = _make_app("2/minute")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.get("/probe")
        await client.get("/probe")
        third = await client.get("/probe")
        assert third.status_code == 429


async def test_rate_limit_response_shape() -> None:
    app = _make_app("1/minute")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.get("/probe")
        exceeded = await client.get("/probe")
    assert exceeded.status_code == 429
    body = exceeded.json()
    assert body["code"] == "rate_limited"
    assert "detail" in body
