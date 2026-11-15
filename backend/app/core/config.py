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

    # CORS — origins allowed to call the API from a browser. Comma-separated
    # in .env. The in-product UI ships on :3000; the dev dashboard at
    # backend's / is same-origin so doesn't need an entry.
    cors_allow_origins: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
    )

    # Admin emails — comma-separated. Anyone in this list can hit the
    # /api/v1/admin/* endpoints. Phase 15 hardening swaps this for a real
    # users.role='admin' check via session.
    admin_emails: str = Field(default="")

    # Database. Defaults are the native localhost services installed by
    # scripts/bootstrap-local.sh; they used to be Docker Compose service
    # hostnames, which is why backend/.env needed localhost overrides.
    database_url: str = Field(
        default="postgresql+asyncpg://platform:platform@localhost:5432/platform"
    )
    database_url_sync: str = Field(
        default="postgresql+psycopg://platform:platform@localhost:5432/platform"
    )

    # Redis
    redis_url: str = Field(default="redis://localhost:6379/0")

    # LLM provider selection. `stub` keeps the Phase 3 deterministic echo
    # provider for tests + the dev dashboard demo path. Per-agent llm_config
    # can override `provider`, `model`, `temperature`, `max_tokens`, and (rare)
    # `api_key` so a single install can mix providers across agents.
    llm_provider: Literal[
        "stub", "ollama", "openrouter", "anthropic", "openai", "gemini",
        "groq", "groq_with_ollama_fallback",
    ] = "stub"

    # Ollama (local, free)
    ollama_host: str = "http://localhost:11434"
    ollama_model: str = "llama3.1:8b"

    # OpenRouter (proxy fronts OpenAI / Anthropic / Llama / etc behind one key)
    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = "meta-llama/llama-3.1-8b-instruct:free"

    # Anthropic (Claude)
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-6"

    # OpenAI (GPT)
    openai_api_key: str = ""
    openai_base_url: str = ""  # blank = SDK default (api.openai.com)
    openai_model: str = "gpt-4o-mini"

    # Gemini (Google)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-1.5-flash"

    # Groq (OpenAI-compatible, fast hosted inference)
    groq_api_key: str = ""
    groq_default_model: str = "llama-3.3-70b-versatile"

    # Embeddings (consumed in Phase 3)
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_dim: int = 384

    # Tool sandbox (consumed in Phase 3)
    workspace_dir: str = "./infra/workspace"
    python_exec_timeout_seconds: int = 10
    python_exec_max_memory_mb: int = 256

    # http_fetch tool — post-decode output shaping for LLM context. The 1 MB
    # transport cap in the tool is a separate raw-download safety net.
    http_fetch_max_chars: int = 8000
    http_fetch_strip_html: bool = True

    # MCP connectors (Phase 17). JSON map of server name -> base URL of a
    # Streamable-HTTP MCP endpoint, e.g.
    #   MCP_SERVERS='{"weather":"http://localhost:9000/mcp"}'
    # Agents reach configured servers through the `mcp_call` tool. Servers are
    # untrusted input; the tool never executes anything locally.
    mcp_servers: str = "{}"
    mcp_timeout_seconds: int = 30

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

    # --- Hardening (Phase 15) ---

    # Rate limiting (slowapi). Values are limits strings, e.g. "60/minute".
    rate_limit_default: str = "60/minute"
    rate_limit_billing: str = "10/minute"
    rate_limit_license_validate: str = "10/minute"
    rate_limit_admin: str = "30/minute"
    rate_limit_enabled: bool = True

    # Prometheus metrics
    metrics_enabled: bool = True

    # Sentry (error tracking, tracing, profiling). Disabled when sentry_dsn is
    # empty; set SENTRY_DSN in .env to enable. Never initialised under pytest.
    sentry_dsn: str = ""
    sentry_send_default_pii: bool = True
    sentry_enable_logs: bool = True
    sentry_traces_sample_rate: float = 1.0
    sentry_profile_session_sample_rate: float = 1.0
    sentry_profile_lifecycle: Literal["manual", "trace"] = "trace"

    # Sandbox — max bytes the file_write tool may write in a single call
    sandbox_max_file_write_bytes: int = 10 * 1024 * 1024

    @property
    def workspace_path(self) -> Path:
        p = Path(self.workspace_dir).expanduser().resolve()
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def mcp_server_map(self) -> dict[str, str]:
        """Parsed MCP_SERVERS map (name -> URL). Returns {} on bad JSON so a
        malformed env var never crashes the app or the tool registry."""
        import json

        try:
            parsed = json.loads(self.mcp_servers or "{}")
        except json.JSONDecodeError:
            return {}
        if not isinstance(parsed, dict):
            return {}
        return {
            str(k): str(v)
            for k, v in parsed.items()
            if isinstance(v, str) and v.strip()
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
