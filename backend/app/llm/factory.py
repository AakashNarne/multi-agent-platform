from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

from app.core.config import settings
from app.core.logging import get_logger
from app.llm.base import LLMProvider
from app.llm.groq_provider import GROQ_BASE_URL
from app.llm.stub import StubLLMProvider

log = get_logger(__name__)

# Hard ceiling on a single completion's max_tokens, regardless of what an
# agent's llm_config requests — keeps one chat turn from running away with
# an unbounded generation cost. Raised from 5000 to give reasoning models
# (deepseek-r1, qwen3, ...) enough room to finish their <think> phase before
# hitting the cap and returning empty content.
MAX_TOKENS_CEILING = 10000

ProviderName = Literal[
    "stub", "ollama", "openrouter", "anthropic", "openai", "gemini",
    "groq", "groq_with_ollama_fallback",
]


@dataclass(slots=True)
class ProviderConfig:
    """Resolved per-call provider configuration. Defaults read from env;
    per-agent `llm_config` overrides take precedence so a single install can
    route different agents to different providers."""

    provider: ProviderName
    model: str
    api_key: str = ""
    base_url: str = ""
    temperature: float = 0.2
    max_tokens: int = 4096


def resolve_config(overrides: dict[str, Any] | None = None) -> ProviderConfig:
    """Merge env defaults with the agent's `llm_config`. Unknown keys are
    ignored — keeps existing agents working as we add fields."""

    o = overrides or {}
    provider_raw = o.get("provider") or settings.llm_provider
    defaults_map = _provider_defaults()
    provider: ProviderName = (
        provider_raw if provider_raw in defaults_map else "stub"
    )
    defaults = defaults_map[provider]
    return ProviderConfig(
        provider=provider,
        model=_str(o.get("model")) or defaults["model"],
        api_key=_str(o.get("api_key")) or defaults["api_key"],
        base_url=_str(o.get("base_url")) or defaults["base_url"],
        temperature=_float(o.get("temperature"), default=0.2),
        max_tokens=min(_int(o.get("max_tokens"), default=4096), MAX_TOKENS_CEILING),
    )


def get_provider(overrides: dict[str, Any] | None = None) -> LLMProvider:
    """Resolve a provider for a single call. Not cached — per-agent overrides
    mean two consecutive calls can need different adapters. The adapters
    themselves are cheap to instantiate; they hold async clients that open
    connections lazily on first use."""

    cfg = resolve_config(overrides)
    if cfg.provider == "stub":
        return StubLLMProvider()
    if cfg.provider == "anthropic":
        from app.llm.anthropic_provider import AnthropicProvider

        return AnthropicProvider(api_key=cfg.api_key, model=cfg.model)
    if cfg.provider == "openai":
        from app.llm.openai_provider import OpenAIProvider

        return OpenAIProvider(
            api_key=cfg.api_key,
            model=cfg.model,
            base_url=cfg.base_url or None,
        )
    if cfg.provider == "openrouter":
        from app.llm.openai_provider import OpenAIProvider

        return OpenAIProvider(
            api_key=cfg.api_key, model=cfg.model, base_url=cfg.base_url,
        )
    if cfg.provider == "gemini":
        from app.llm.gemini_provider import GeminiProvider

        return GeminiProvider(api_key=cfg.api_key, model=cfg.model)
    if cfg.provider == "ollama":
        from app.llm.ollama_provider import OllamaProvider

        return OllamaProvider(host=cfg.base_url, model=cfg.model)
    if cfg.provider == "groq":
        from app.llm.groq_provider import GroqProvider

        return GroqProvider(
            api_key=cfg.api_key, model=cfg.model, base_url=cfg.base_url or GROQ_BASE_URL,
        )
    if cfg.provider == "groq_with_ollama_fallback":
        from app.llm.fallback_provider import FallbackProvider
        from app.llm.groq_provider import GroqProvider
        from app.llm.ollama_provider import OllamaProvider

        primary = GroqProvider(
            api_key=cfg.api_key, model=cfg.model, base_url=cfg.base_url or GROQ_BASE_URL,
        )
        fallback = OllamaProvider(
            host=settings.ollama_host, model=settings.ollama_model,
        )
        return FallbackProvider(primary=primary, fallback=fallback)
    log.warning("unknown_llm_provider", provider=cfg.provider)
    return StubLLMProvider()


def known_providers() -> list[str]:
    """Every provider name the factory can instantiate."""

    return list(_provider_defaults().keys())


def default_model(provider: str) -> str:
    """The model that would be used for `provider` with no per-agent override.
    Empty string for an unknown provider."""

    for name, entry in _provider_defaults().items():
        if name == provider:
            return entry["model"]
    return ""


def enabled_providers() -> list[str]:
    """Providers considered usable in the current install. A provider is enabled
    when its credentials are present; the platform's active provider and the
    `stub` provider are always enabled so the platform default always validates.
    `ollama` needs no key, so it counts as enabled only when it is the active
    provider (we can't confirm a local model is pulled from here)."""

    enabled: set[str] = {"stub", settings.llm_provider}
    if settings.openai_api_key:
        enabled.add("openai")
    if settings.anthropic_api_key:
        enabled.add("anthropic")
    if settings.gemini_api_key:
        enabled.add("gemini")
    if settings.openrouter_api_key:
        enabled.add("openrouter")
    if settings.groq_api_key:
        enabled.add("groq")
        enabled.add("groq_with_ollama_fallback")
    return [p for p in known_providers() if p in enabled]


def _str(value: Any) -> str:
    return value if isinstance(value, str) else ""


def _float(value: Any, *, default: float) -> float:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    return default


def _int(value: Any, *, default: int) -> int:
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    return default


def _provider_defaults() -> dict[ProviderName, dict[str, str]]:
    """Built lazily so tests that monkeypatch settings see fresh values."""

    return {
        "stub": {"model": "stub-echo-1", "api_key": "", "base_url": ""},
        "ollama": {
            "model": settings.ollama_model,
            "api_key": "",
            "base_url": settings.ollama_host,
        },
        "openrouter": {
            "model": settings.openrouter_model,
            "api_key": settings.openrouter_api_key,
            "base_url": settings.openrouter_base_url,
        },
        "anthropic": {
            "model": settings.anthropic_model,
            "api_key": settings.anthropic_api_key,
            "base_url": "",
        },
        "openai": {
            "model": settings.openai_model,
            "api_key": settings.openai_api_key,
            "base_url": settings.openai_base_url,
        },
        "gemini": {
            "model": settings.gemini_model,
            "api_key": settings.gemini_api_key,
            "base_url": "",
        },
        "groq": {
            "model": settings.groq_default_model,
            "api_key": settings.groq_api_key,
            "base_url": GROQ_BASE_URL,
        },
        "groq_with_ollama_fallback": {
            "model": settings.groq_default_model,
            "api_key": settings.groq_api_key,
            "base_url": GROQ_BASE_URL,
        },
    }
