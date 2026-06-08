from __future__ import annotations

from app.core.logging import _redact_secrets


def _call(method: str = "info", **kwargs: object) -> dict[str, object]:
    event_dict: dict[str, object] = {"event": "test", **kwargs}
    return _redact_secrets(None, method, event_dict)


def test_api_key_is_redacted() -> None:
    result = _call(api_key="super-secret")
    assert result["api_key"] == "***"


def test_authorization_is_redacted() -> None:
    result = _call(authorization="Bearer tok123")
    assert result["authorization"] == "***"


def test_license_key_is_redacted() -> None:
    result = _call(license_key="BASIC-XXXX-YYYY-ZZZZ")
    assert result["license_key"] == "***"


def test_stripe_signature_is_redacted() -> None:
    result = _call(stripe_signature="t=1,v1=abc")
    assert result["stripe_signature"] == "***"


def test_password_is_redacted() -> None:
    result = _call(password="hunter2")
    assert result["password"] == "***"


def test_client_secret_is_redacted() -> None:
    result = _call(client_secret="pi_xxx_secret_yyy")
    assert result["client_secret"] == "***"


def test_non_sensitive_key_is_not_redacted() -> None:
    result = _call(username="alice", route="/health")
    assert result["username"] == "alice"
    assert result["route"] == "/health"


def test_prompt_truncated_at_info() -> None:
    long_prompt = "x" * 300
    result = _call(method="info", prompt=long_prompt)
    assert isinstance(result["prompt"], str)
    assert len(result["prompt"]) < 300
    assert "[truncated]" in str(result["prompt"])


def test_prompt_not_truncated_at_debug() -> None:
    long_prompt = "x" * 300
    result = _call(method="debug", prompt=long_prompt)
    assert result["prompt"] == long_prompt


def test_messages_list_summarised_at_info() -> None:
    msgs = [{"role": "user", "content": "hi"}] * 5
    result = _call(method="info", messages=msgs)
    assert isinstance(result["messages"], str)
    assert "5" in str(result["messages"])


def test_short_prompt_not_truncated() -> None:
    result = _call(prompt="short")
    assert result["prompt"] == "short"
