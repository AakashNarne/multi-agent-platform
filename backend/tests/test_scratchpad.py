from __future__ import annotations

import uuid
from typing import Any

from app.workflows.scratchpad import Scratchpad


class _FakeRedisHash:
    """In-memory stand-in for the subset of redis.asyncio.Redis methods the
    Scratchpad actually uses (hset/hget/hgetall/delete/expire). All values are
    stored as strings, matching how decoded redis-py would behave."""

    def __init__(self) -> None:
        self._store: dict[str, dict[str, str]] = {}
        self.expirations: dict[str, int] = {}

    async def hset(self, key: str, field: str, value: str) -> int:
        bucket = self._store.setdefault(key, {})
        existed = field in bucket
        bucket[field] = value
        return 0 if existed else 1

    async def hget(self, key: str, field: str) -> str | None:
        bucket = self._store.get(key)
        return None if bucket is None else bucket.get(field)

    async def hgetall(self, key: str) -> dict[str, str]:
        return dict(self._store.get(key, {}))

    async def expire(self, key: str, ttl: int) -> bool:
        self.expirations[key] = ttl
        return True

    async def delete(self, key: str) -> int:
        return 1 if self._store.pop(key, None) is not None else 0


async def test_scratchpad_set_then_get_roundtrips_strings() -> None:
    run_id = uuid.uuid4()
    fake: Any = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)
    await pad.set("k", "hello")
    assert await pad.get("k") == "hello"


async def test_scratchpad_set_then_get_roundtrips_complex_values() -> None:
    run_id = uuid.uuid4()
    fake: Any = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)
    await pad.set("counts", {"a": 1, "b": [1, 2, 3]})
    assert await pad.get("counts") == {"a": 1, "b": [1, 2, 3]}


async def test_scratchpad_all_returns_decoded_dict() -> None:
    run_id = uuid.uuid4()
    fake: Any = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)
    await pad.set("a", "alpha")
    await pad.set("b", 42)
    snap = await pad.all()
    assert snap == {"a": "alpha", "b": 42}


async def test_scratchpad_missing_key_returns_none() -> None:
    run_id = uuid.uuid4()
    fake: Any = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)
    assert await pad.get("nope") is None


async def test_scratchpad_set_refreshes_ttl() -> None:
    run_id = uuid.uuid4()
    fake = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)  # type: ignore[arg-type]
    await pad.set("a", "alpha")
    key = f"scratchpad:run:{run_id}"
    assert fake.expirations.get(key) is not None


async def test_scratchpad_delete_removes_all_fields() -> None:
    run_id = uuid.uuid4()
    fake: Any = _FakeRedisHash()
    pad = Scratchpad(run_id, redis=fake)
    await pad.set("a", 1)
    await pad.set("b", 2)
    await pad.delete()
    assert await pad.all() == {}
