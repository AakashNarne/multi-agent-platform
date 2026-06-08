"""Deprecated shim. Use app.workflows.events.Event instead."""

from app.workflows.events import Event

EventType = str

__all__ = ["Event", "EventType"]
