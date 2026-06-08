from __future__ import annotations

from app.llm.factory import ProviderConfig, resolve_config


def test_resolve_defaults_to_stub_when_provider_unset(monkeypatch) -> None:
    from app.core import config as cfg_mod

    monkeypatch.setattr(cfg_mod.settings, "llm_provider", "stub", raising=False)
    cfg = resolve_config()
    assert cfg.provider == "stub"
    assert cfg.model == "stub-echo-1"


def test_resolve_uses_env_default_when_overrides_empty(monkeypatch) -> None:
    from app.core import config as cfg_mod

    monkeypatch.setattr(cfg_mod.settings, "llm_provider", "anthropic", raising=False)
    monkeypatch.setattr(cfg_mod.settings, "anthropic_api_key", "sk-ant-test", raising=False)
    monkeypatch.setattr(cfg_mod.settings, "anthropic_model", "claude-sonnet-4-6", raising=False)
    cfg = resolve_config()
    assert cfg.provider == "anthropic"
    assert cfg.api_key == "sk-ant-test"
    assert cfg.model == "claude-sonnet-4-6"


def test_resolve_per_agent_override_wins_over_env(monkeypatch) -> None:
    from app.core import config as cfg_mod

    monkeypatch.setattr(cfg_mod.settings, "llm_provider", "ollama", raising=False)
    monkeypatch.setattr(cfg_mod.settings, "openai_api_key", "sk-from-env", raising=False)
    cfg = resolve_config(
        {"provider": "openai", "model": "gpt-4o", "temperature": 0.9, "max_tokens": 2048},
    )
    assert cfg.provider == "openai"
    assert cfg.model == "gpt-4o"
    assert cfg.api_key == "sk-from-env"  # env api key still picked up
    assert cfg.temperature == 0.9
    assert cfg.max_tokens == 2048


def test_resolve_agent_can_override_api_key(monkeypatch) -> None:
    from app.core import config as cfg_mod

    monkeypatch.setattr(cfg_mod.settings, "llm_provider", "anthropic", raising=False)
    monkeypatch.setattr(cfg_mod.settings, "anthropic_api_key", "sk-default", raising=False)
    cfg = resolve_config({"api_key": "sk-per-agent"})
    assert cfg.api_key == "sk-per-agent"


def test_resolve_falls_back_to_stub_on_unknown_provider() -> None:
    cfg = resolve_config({"provider": "not-a-real-provider"})
    assert cfg.provider == "stub"


def test_resolve_ignores_non_numeric_temperature() -> None:
    cfg = resolve_config({"temperature": "hot"})
    assert cfg.temperature == 0.2


def test_resolve_ignores_bool_for_max_tokens() -> None:
    # `True` is technically an int in Python — must not be treated as 1.
    cfg = resolve_config({"max_tokens": True})
    assert cfg.max_tokens == 1024


def test_provider_config_dataclass_fields() -> None:
    c = ProviderConfig(provider="stub", model="x")
    assert c.api_key == ""
    assert c.base_url == ""
    assert c.temperature == 0.2
    assert c.max_tokens == 1024
