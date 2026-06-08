from __future__ import annotations

import contextlib
import json
import time
import uuid
from collections.abc import AsyncIterator
from dataclasses import asdict, dataclass, field
from typing import Any, Protocol

from redis.asyncio import Redis

from app.core.logging import get_logger
from app.core.redis import get_redis

log = get_logger(__name__)


@dataclass(slots=True)
class Event:
    type: str
    run_id: str
    ts: float = field(default_factory=time.time)
    payload: dict[str, Any] = field(default_factory=dict)

    def to_json(self) -> str:
        return json.dumps(asdict(self), default=str)


def channel(run_id: uuid.UUID | str) -> str:
    return f"events:run:{run_id}"


class EventPublisher(Protocol):
    async def publish(self, event: Event) -> None:
        ...


class RedisEventPublisher:
    """Redis pub/sub publisher. One channel per run."""

    def __init__(self, redis: Redis[str] | None = None) -> None:
        self._redis: Redis[str] = redis or get_redis()

    async def publish(self, event: Event) -> None:
        try:
            await self._redis.publish(channel(event.run_id), event.to_json())
        except Exception as exc:
            # Publishing must never break a run; log and move on.
            log.warning("event_publish_failed", error=str(exc), type=event.type)


class NullEventPublisher:
    """No-op publisher, used in unit tests that don't care about streaming."""

    async def publish(self, event: Event) -> None:
        return None


def get_publisher() -> EventPublisher:
    return RedisEventPublisher()


async def subscribe(run_id: uuid.UUID | str, redis: Redis[str] | None = None) -> AsyncIterator[str]:
    """Async generator yielding raw JSON strings as they arrive on the run's channel.

    Caller is responsible for closing the underlying pubsub via ``aclose()`` on
    the iterator, e.g. wrapping in ``async with contextlib.aclosing(...)``.
    """
    r = redis or get_redis()
    pubsub = r.pubsub()
    try:
        await pubsub.subscribe(channel(run_id))
        while True:
            msg = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
            if msg is None:
                continue
            data = msg.get("data")
            if isinstance(data, bytes):
                yield data.decode("utf-8", errors="replace")
            elif isinstance(data, str):
                yield data
    finally:
        with contextlib.suppress(Exception):
            await pubsub.unsubscribe(channel(run_id))
        await pubsub.aclose()
