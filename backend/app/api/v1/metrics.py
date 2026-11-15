from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import PlainTextResponse

from app.core.metrics import CONTENT_TYPE_LATEST, metrics_output

router = APIRouter(tags=["metrics"])


@router.get("/metrics", response_class=PlainTextResponse, include_in_schema=False)
async def get_metrics() -> PlainTextResponse:
    """Prometheus text-format metrics exposition.

    In production this endpoint should be blocked from external access by
    the reverse proxy and left reachable only to a local scraper — see
    docs/self-hosting.md.
    """
    return PlainTextResponse(metrics_output(), media_type=CONTENT_TYPE_LATEST)
