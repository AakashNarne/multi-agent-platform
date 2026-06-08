"""Deprecated shim. Use app.workflows.events.RedisEventPublisher instead."""

from app.workflows.events import RedisEventPublisher as EventBus

event_bus = EventBus()

__all__ = ["EventBus", "event_bus"]
