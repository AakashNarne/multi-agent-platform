from __future__ import annotations

import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from pathlib import Path

import structlog
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import update
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.v1.router import api_router_v1
from app.core.config import settings
from app.core.db import SessionLocal
from app.core.errors import install_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.metrics import HTTP_REQUEST_DURATION, HTTP_REQUESTS_TOTAL
from app.core.rate_limit import limiter
from app.core.redis import close_redis
from app.models import Run
from app.scheduler import scheduler_service

STATIC_DIR = Path(__file__).resolve().parent / "static"


def _parse_origins(raw: str) -> list[str]:
    return [o.strip() for o in raw.split(",") if o.strip()]


def _init_sentry() -> None:
    import sys

    if not settings.sentry_dsn or "pytest" in sys.modules:
        return
    import sentry_sdk

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        send_default_pii=settings.sentry_send_default_pii,
        enable_logs=settings.sentry_enable_logs,
        traces_sample_rate=settings.sentry_traces_sample_rate,
        profile_session_sample_rate=settings.sentry_profile_session_sample_rate,
        profile_lifecycle=settings.sentry_profile_lifecycle,
    )


class _RequestLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request_id = request.headers.get("x-request-id") or str(uuid.uuid4())
        structlog.contextvars.clear_contextvars()
        structlog.contextvars.bind_contextvars(request_id=request_id)

        start = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            return response
        finally:
            duration_ms = int((time.perf_counter() - start) * 1000)
            route = request.url.path
            if settings.metrics_enabled:
                HTTP_REQUESTS_TOTAL.labels(
                    method=request.method,
                    route=route,
                    status=str(status_code),
                ).inc()
                HTTP_REQUEST_DURATION.labels(
                    method=request.method,
                    route=route,
                ).observe(duration_ms / 1000.0)
            get_logger("app.http").info(
                "http_request",
                method=request.method,
                route=route,
                status=status_code,
                duration_ms=duration_ms,
                request_id=request_id,
            )


async def _fail_orphaned_runs() -> None:
    """Runs execute as in-process asyncio tasks, so any run still `pending`/
    `running` at startup was killed by the previous process exiting (dev
    reload, crash, redeploy) and can never finish. Mark them failed — left
    alone they'd read as live forever, and a stuck agent run would trip the
    one-run-per-agent guard on every subsequent request for that agent."""
    async with SessionLocal() as session:
        result = await session.execute(
            update(Run)
            .where(Run.status.in_(("pending", "running")))
            .values(
                status="failed",
                error="interrupted by backend restart",
                completed_at=datetime.now(UTC),
            )
        )
        await session.commit()
        count = int(getattr(result, "rowcount", 0) or 0)
        if count:
            get_logger("app.main").info("orphaned_runs_failed", count=count)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    log = get_logger("app.main")
    log.info("startup", environment=settings.environment, llm_provider=settings.llm_provider)
    try:
        await _fail_orphaned_runs()
    except Exception as exc:
        log.warning("orphaned_run_sweep_failed", error=str(exc))
    try:
        await scheduler_service.start()
    except Exception as exc:
        log.warning("scheduler_start_failed", error=str(exc))
    try:
        yield
    finally:
        await scheduler_service.shutdown()
        await close_redis()
        log.info("shutdown")


def create_app() -> FastAPI:
    _init_sentry()
    app = FastAPI(
        title="Multi-Agent Platform",
        version="0.7.0",
        docs_url="/docs",
        redoc_url=None,
        lifespan=lifespan,
    )

    app.state.limiter = limiter

    async def _rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
        return JSONResponse(
            status_code=429,
            content={"detail": "too many requests", "code": "rate_limited"},
        )

    app.add_exception_handler(RateLimitExceeded, _rate_limit_handler)  # type: ignore[arg-type]

    install_exception_handlers(app)
    app.include_router(api_router_v1, prefix="/api/v1")

    origins = _parse_origins(settings.cors_allow_origins)
    # Middlewares are applied LIFO — last add_middleware call = outermost wrapper.
    # Order: CORSMiddleware (innermost) → SlowAPIMiddleware → _RequestLoggingMiddleware (outermost)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
        expose_headers=["*"],
    )
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(_RequestLoggingMiddleware)

    @app.get("/", include_in_schema=False)
    async def index() -> FileResponse:
        return FileResponse(STATIC_DIR / "index.html")

    if settings.environment == "development":

        @app.get("/sentry-debug", include_in_schema=False)
        async def trigger_error() -> None:
            _ = 1 / 0

    return app


app = create_app()
