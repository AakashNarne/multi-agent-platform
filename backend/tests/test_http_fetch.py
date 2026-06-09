from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.tools.http_fetch import HttpFetchTool

URL = "http://example.com/page"


def _install_fake_client(
    monkeypatch: pytest.MonkeyPatch, response: httpx.Response,
) -> None:
    class FakeAsyncClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            pass

        async def __aenter__(self) -> FakeAsyncClient:
            return self

        async def __aexit__(self, *args: Any) -> bool:
            return False

        async def get(
            self, url: str, headers: dict[str, str] | None = None,
        ) -> httpx.Response:
            return response

    monkeypatch.setattr("app.tools.http_fetch.httpx.AsyncClient", FakeAsyncClient)


def _response(text: str, content_type: str) -> httpx.Response:
    return httpx.Response(
        200,
        text=text,
        headers={"content-type": content_type},
        request=httpx.Request("GET", URL),
    )


async def test_short_text_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    body = "x" * 1000
    _install_fake_client(monkeypatch, _response(body, "text/plain; charset=utf-8"))

    result = await HttpFetchTool().call(url=URL)

    assert result.ok
    assert result.output == body
    assert "truncated, original was" not in result.output
    assert result.metadata is not None
    assert result.metadata["chars_returned"] == 1000
    assert result.metadata["chars_original"] == 1000
    assert result.metadata["stripped_html"] is False


async def test_long_text_truncated(monkeypatch: pytest.MonkeyPatch) -> None:
    body = "a" * 20000
    _install_fake_client(monkeypatch, _response(body, "text/plain; charset=utf-8"))

    result = await HttpFetchTool().call(url=URL)

    assert result.ok
    assert result.output.startswith("a" * 8000)
    assert "[...truncated, original was 20000 chars]" in result.output
    assert result.metadata is not None
    assert result.metadata["chars_original"] == 20000
    assert result.metadata["chars_returned"] == len(result.output)
    assert result.metadata["stripped_html"] is False
    # The byte-level transport cap was not hit (20 KB < 1 MB).
    assert result.metadata["truncated"] is False


async def test_html_stripped(monkeypatch: pytest.MonkeyPatch) -> None:
    html = "<html><body><h1>Title</h1><p>Hello   world</p></body></html>"
    _install_fake_client(monkeypatch, _response(html, "text/html; charset=utf-8"))

    result = await HttpFetchTool().call(url=URL)

    assert result.ok
    assert result.output == "Title Hello world"
    assert "<" not in result.output
    assert result.metadata is not None
    assert result.metadata["stripped_html"] is True


async def test_html_stripped_then_truncated(monkeypatch: pytest.MonkeyPatch) -> None:
    html = "<p>" + ("word " * 5000) + "</p>"
    _install_fake_client(monkeypatch, _response(html, "text/html; charset=utf-8"))

    result = await HttpFetchTool().call(url=URL)

    assert result.ok
    assert result.metadata is not None
    assert result.metadata["stripped_html"] is True
    assert "[...truncated, original was" in result.output
    assert result.metadata["chars_returned"] == len(result.output)
    assert "<p>" not in result.output


async def test_json_not_stripped(monkeypatch: pytest.MonkeyPatch) -> None:
    body = '{"key": "value", "n": 1}'
    _install_fake_client(monkeypatch, _response(body, "application/json"))

    result = await HttpFetchTool().call(url=URL)

    assert result.ok
    assert result.output == body
    assert result.metadata is not None
    assert result.metadata["stripped_html"] is False
    assert "truncated, original was" not in result.output
