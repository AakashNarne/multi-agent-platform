"""Deprecated shim — see app.workflows.events for the canonical event system."""

from app.workflows.events import (
    Event,
    EventPublisher,
    NullEventPublisher,
    RedisEventPublisher,
    channel,
    get_publisher,
    subscribe,
)

__all__ = [
    "Event",
    "EventPublisher",
    "NullEventPublisher",
    "RedisEventPublisher",
    "channel",
    "get_publisher",
    "subscribe",
]
