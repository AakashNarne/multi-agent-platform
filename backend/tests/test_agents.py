from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.agents.runtime import _humanize_llm_error
from app.api.v1.agents import validate_llm_config
from app.core.config import settings
from app.core.errors import AppError
from app.llm import factory

# --- validate_llm_config: the agent-creation contract ---------------------


def test_empty_llm_config_is_allowed() -> None:
    # Empty means "use the platform default" — must never raise.
    validate_llm_config({})


def test_pinned_config_missing_provider_rejected() -> None:
    with pytest.raises(AppError) as exc_info:
        validate_llm_config({"model": "gpt-4o-mini"})
    assert exc_info.value.status_code == 400
    assert exc_info.value.code == "invalid_llm_config"


def test_pinned_config_missing_model_rejected() -> None:
    with pytest.raises(AppError) as exc_info:
        validate_llm_config({"provider": "openai"})
    assert exc_info.value.status_code == 400
    assert exc_info.value.code == "invalid_llm_config"


def test_unknown_provider_rejected() -> None:
    with pytest.raises(AppError) as exc_info:
        validate_llm_config({"provider": "banana", "model": "x"})
    assert exc_info.value.status_code == 400
    assert exc_info.value.code == "unknown_provider"


def test_provider_not_enabled_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    # Platform on stub with no anthropic key → anthropic is not reachable.
    monkeypatch.setattr(settings, "llm_provider", "stub")
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    with pytest.raises(AppError) as exc_info:
        validate_llm_config({"provider": "anthropic", "model": "claude-sonnet-4-6"})
    assert exc_info.value.status_code == 400
    assert exc_info.value.code == "provider_not_enabled"
    assert "anthropic" in exc_info.value.detail


def test_enabled_provider_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_provider", "stub")
    monkeypatch.setattr(settings, "openai_api_key", "sk-test")
    # openai is enabled via its key → must not raise.
    validate_llm_config({"provider": "openai", "model": "gpt-4o-mini"})


# --- factory provider-introspection helpers -------------------------------


def test_enabled_providers_includes_active_and_stub(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "llm_provider", "ollama")
    for key in (
        "openai_api_key",
        "anthropic_api_key",
        "gemini_api_key",
        "groq_api_key",
        "openrouter_api_key",
    ):
        monkeypatch.setattr(settings, key, "")
    enabled = factory.enabled_providers()
    assert "stub" in enabled
    assert "ollama" in enabled  # the active provider is always enabled
    assert "anthropic" not in enabled


def test_enabled_providers_from_api_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "llm_provider", "stub")
    monkeypatch.setattr(settings, "groq_api_key", "gsk-test")
    enabled = factory.enabled_providers()
    assert "groq" in enabled
    assert "groq_with_ollama_fallback" in enabled


def test_default_model_known_and_unknown(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "openai_model", "gpt-4o-mini")
    assert factory.default_model("openai") == "gpt-4o-mini"
    assert factory.default_model("nope") == ""


# --- /agent-config/defaults endpoint (no DB) ------------------------------


async def test_agent_config_defaults_endpoint(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "llm_provider", "openai")
    monkeypatch.setattr(settings, "openai_api_key", "sk-test")
    monkeypatch.setattr(settings, "openai_model", "gpt-4o-mini")
    resp = await client.get("/api/v1/agent-config/defaults")
    assert resp.status_code == 200
    body = resp.json()
    assert body["provider"] == "openai"
    assert body["model"] == "gpt-4o-mini"
    providers = {p["provider"] for p in body["enabled_providers"]}
    assert "openai" in providers
    tool_names = {t["name"] for t in body["tools"]}
    assert "web_search" in tool_names


# --- runtime error wrapping -----------------------------------------------


def test_humanize_llm_error_is_friendly() -> None:
    exc = RuntimeError(
        "500 Server Error for url http://localhost:11434/api/chat\n"
        "raw traceback detail line"
    )
    msg = _humanize_llm_error(exc, "ollama")
    assert "ollama" in msg
    assert "returned an error" in msg
    assert "Try running again" in msg
    # Only the first line is surfaced, not the whole raw dump.
    assert "raw traceback detail line" not in msg
