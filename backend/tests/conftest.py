from __future__ import annotations

from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.db import engine
from app.main import app


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture(autouse=True)
async def _dispose_db_engine_per_test() -> AsyncIterator[None]:
    """pytest-asyncio tears down a fresh event loop per test function, but
    the app's async engine (app/core/db.py) is a module-level singleton whose
    pooled connections are bound to whichever loop opened them. Without this,
    any test after the first one to touch the DB fails with 'Event loop is
    closed' / 'attached to a different loop' when the stale pooled connection
    is reused or torn down. Disposing after every test forces a fresh
    connection (and thus a fresh loop binding) next time."""
    yield
    await engine.dispose()
