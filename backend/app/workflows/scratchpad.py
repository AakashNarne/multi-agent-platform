from __future__ import annotations

import json
import uuid
from typing import Any

from redis.asyncio import Redis

from app.core.redis import get_redis

# Short-lived shared state for a workflow run. Backed by a Redis hash with a
# 24-hour TTL so abandoned runs eventually self-clean.
_TTL_SECONDS = 60 * 60 * 24


def _key(run_id: uuid.UUID) -> str:
    return f"scratchpad:run:{run_id}"


class Scratchpad:
    def __init__(self, run_id: uuid.UUID, redis: Redis[str] | None = None) -> None:
        self.run_id = run_id
        self._redis: Redis[str] = redis or get_redis()
        self._key = _key(run_id)

    async def set(self, key: str, value: Any) -> None:
        await self._redis.hset(self._key, key, json.dumps(value, default=str))
        await self._redis.expire(self._key, _TTL_SECONDS)

    async def get(self, key: str) -> Any:
        raw = await self._redis.hget(self._key, key)
        if raw is None:
            return None
        return _safe_loads(raw)

    async def all(self) -> dict[str, Any]:
        raw = await self._redis.hgetall(self._key)
        return {k: _safe_loads(v) for k, v in raw.items()}

    async def delete(self) -> None:
        await self._redis.delete(self._key)


def _safe_loads(raw: str) -> Any:
    try:
        return json.loads(raw)
    except (json.JSONDecodeError, TypeError):
        return raw
