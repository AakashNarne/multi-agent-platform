from __future__ import annotations

import json
import uuid

from app.workflows.events import (
    Event,
    NullEventPublisher,
    RedisEventPublisher,
    channel,
)


class _RecordingRedis:
    """Minimal stand-in for redis.asyncio.Redis. Captures publish() calls."""

    def __init__(self) -> None:
        self.published: list[tuple[str, str]] = []

    async def publish(self, ch: str, message: str) -> int:
        self.published.append((ch, message))
        return 1


def test_event_to_json_roundtrips() -> None:
    e = Event(type="run.started", run_id="abc", payload={"x": 1, "y": "two"})
    parsed = json.loads(e.to_json())
    assert parsed["type"] == "run.started"
    assert parsed["run_id"] == "abc"
    assert parsed["payload"] == {"x": 1, "y": "two"}
    assert isinstance(parsed["ts"], (int, float))


def test_channel_format() -> None:
    rid = uuid.UUID("11111111-1111-1111-1111-111111111111")
    assert channel(rid) == "events:run:11111111-1111-1111-1111-111111111111"
    assert channel("abc") == "events:run:abc"


async def test_null_publisher_silently_accepts() -> None:
    p = NullEventPublisher()
    await p.publish(Event(type="x", run_id="r"))


async def test_redis_publisher_uses_run_channel_and_json_body() -> None:
    fake = _RecordingRedis()
    pub = RedisEventPublisher(redis=fake)  # type: ignore[arg-type]
    await pub.publish(Event(type="run.started", run_id="r1", payload={"k": "v"}))
    assert len(fake.published) == 1
    ch, body = fake.published[0]
    assert ch == "events:run:r1"
    decoded = json.loads(body)
    assert decoded["type"] == "run.started"
    assert decoded["payload"] == {"k": "v"}


async def test_redis_publisher_swallows_errors() -> None:
    class _BoomRedis:
        async def publish(self, ch: str, message: str) -> int:
            raise RuntimeError("redis unavailable")

    pub = RedisEventPublisher(redis=_BoomRedis())  # type: ignore[arg-type]
    # Must not raise — publishing failures are logged, not propagated, so a
    # bad bus can't kill a run.
    await pub.publish(Event(type="run.started", run_id="r1"))
