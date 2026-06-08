from __future__ import annotations

import os

from prometheus_client import (
    CONTENT_TYPE_LATEST,
    CollectorRegistry,
    Counter,
    Histogram,
    generate_latest,
    multiprocess,
)

HTTP_REQUESTS_TOTAL: Counter = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "route", "status"],
)
HTTP_REQUEST_DURATION: Histogram = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "route"],
)
AGENT_RUNS_TOTAL: Counter = Counter(
    "agent_runs_total",
    "Total agent runs by status",
    ["status"],
)
WORKFLOW_RUNS_TOTAL: Counter = Counter(
    "workflow_runs_total",
    "Total workflow runs by status",
    ["status"],
)
LLM_TOKENS_TOTAL: Counter = Counter(
    "llm_tokens_total",
    "Total LLM tokens consumed",
    ["provider", "model", "direction"],
)
ORDERS_TOTAL: Counter = Counter(
    "orders_total",
    "Total orders by status and kind",
    ["status", "kind"],
)


def metrics_output() -> bytes:
    """Return Prometheus text-format metrics.

    Uses MultiProcessCollector when PROMETHEUS_MULTIPROC_DIR is set
    (gunicorn multi-worker). Falls back to the default registry for
    single-process uvicorn.
    """
    mp_dir = os.environ.get("PROMETHEUS_MULTIPROC_DIR")
    if mp_dir:
        registry = CollectorRegistry()
        multiprocess.MultiProcessCollector(registry)  # type: ignore[no-untyped-call]
        return generate_latest(registry)
    return generate_latest()


__all__ = [
    "AGENT_RUNS_TOTAL",
    "CONTENT_TYPE_LATEST",
    "HTTP_REQUESTS_TOTAL",
    "HTTP_REQUEST_DURATION",
    "LLM_TOKENS_TOTAL",
    "ORDERS_TOTAL",
    "WORKFLOW_RUNS_TOTAL",
    "metrics_output",
]
