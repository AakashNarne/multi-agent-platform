from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse

from app.api.v1.router import api_router_v1
from app.core.config import settings
from app.core.errors import install_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.core.redis import close_redis

STATIC_DIR = Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    log = get_logger("app.main")
    log.info("startup", environment=settings.environment, llm_provider=settings.llm_provider)
    try:
        yield
    finally:
        await close_redis()
        log.info("shutdown")


def create_app() -> FastAPI:
    app = FastAPI(
        title="Multi-Agent Platform",
        version="0.3.0",
        docs_url="/docs",
        redoc_url=None,
        lifespan=lifespan,
    )
    install_exception_handlers(app)
    app.include_router(api_router_v1, prefix="/api/v1")

    @app.get("/", include_in_schema=False)
    async def index() -> FileResponse:
        return FileResponse(STATIC_DIR / "index.html")

    return app


app = create_app()
