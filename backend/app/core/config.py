from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # App
    environment: Literal["development", "production"] = "development"
    log_level: str = "INFO"
    backend_port: int = 8000
    api_key: str = Field(default="change-me-to-a-long-random-string")

    # Database
    database_url: str = Field(
        default="postgresql+asyncpg://platform:platform@postgres:5432/platform"
    )
    database_url_sync: str = Field(
        default="postgresql+psycopg://platform:platform@postgres:5432/platform"
    )

    # Redis
    redis_url: str = Field(default="redis://redis:6379/0")

    # LLM (consumed in Phase 13)
    llm_provider: Literal["ollama", "openrouter"] = "ollama"
    ollama_host: str = "http://ollama:11434"
    ollama_model: str = "llama3.1:8b"
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = "meta-llama/llama-3.1-8b-instruct:free"

    # Embeddings (consumed in Phase 3)
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_dim: int = 384

    # Tool sandbox (consumed in Phase 3)
    workspace_dir: str = "./infra/workspace"
    python_exec_timeout_seconds: int = 10
    python_exec_max_memory_mb: int = 256

    # Embedding stub for tests / quick boot (skips sentence-transformers model download)
    embedding_stub: bool = False

    # Stripe (consumed in Phase 12)
    stripe_secret_key: str = ""
    stripe_publishable_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_connect_client_id: str = ""
    marketplace_fee_bps: int = 1700

    # Pricing (reference defaults; canonical values live in Stripe)
    price_basic_license_usd: int = 10
    price_pro_upgrade_usd: int = 15

    @property
    def workspace_path(self) -> Path:
        p = Path(self.workspace_dir).expanduser().resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
