from __future__ import annotations

import logging
import sys
from collections.abc import MutableMapping
from typing import Any, cast

import structlog

from app.core.config import settings

_REDACT_KEYS: frozenset[str] = frozenset({
    "api_key",
    "authorization",
    "x-api-key",
    "license_key",
    "stripe_signature",
    "password",
    "secret",
    "token",
    "client_secret",
})

_TRUNCATE_KEYS: frozenset[str] = frozenset({"prompt", "messages", "completion"})
_TRUNCATE_MAX: int = 200


def _redact_secrets(
    logger: Any,
    method: str,
    event_dict: MutableMapping[str, Any],
) -> MutableMapping[str, Any]:
    for key in list(event_dict.keys()):
        if key.lower() in _REDACT_KEYS:
            event_dict[key] = "***"
    if method != "debug":
        for key in _TRUNCATE_KEYS:
            if key not in event_dict:
                continue
            value = event_dict[key]
            if isinstance(value, str) and len(value) > _TRUNCATE_MAX:
                event_dict[key] = value[:_TRUNCATE_MAX] + "...[truncated]"
            elif isinstance(value, list):
                event_dict[key] = f"[{len(value)} item(s)][truncated at INFO]"
    return event_dict


def configure_logging() -> None:
    level = getattr(logging, settings.log_level.upper(), logging.INFO)

    logging.basicConfig(
        format="%(message)s",
        stream=sys.stdout,
        level=level,
    )

    shared_processors: list[structlog.types.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.StackInfoRenderer(),
        structlog.processors.TimeStamper(fmt="iso"),
        _redact_secrets,
    ]

    if settings.environment == "production":
        renderer: structlog.types.Processor = structlog.processors.JSONRenderer()
    else:
        renderer = structlog.dev.ConsoleRenderer(colors=True)

    structlog.configure(
        processors=[*shared_processors, renderer],
        wrapper_class=structlog.make_filtering_bound_logger(level),
        context_class=dict,
        logger_factory=structlog.PrintLoggerFactory(),
        cache_logger_on_first_use=True,
    )


def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    return cast(structlog.stdlib.BoundLogger, structlog.get_logger(name))
