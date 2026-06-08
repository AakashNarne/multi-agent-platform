from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.tools import list_tools


async def test_draft_agent_fallback(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Force the stub provider so the call is hermetic (no network). The stub's
    # echo is unparseable JSON, so the endpoint takes the heuristic fallback.
    monkeypatch.setattr(settings, "llm_provider", "stub")
    resp = await client.post(
        "/api/v1/assistant/draft-agent",
        json={"description": "Search the web for competitor info and save a report file."},
    )
    assert resp.status_code == 200
    body = resp.json()

    assert body["name"]
    assert body["role"]
    assert body["source"] == "fallback"

    valid = {t.name for t in list_tools()}
    assert set(body["tools"]).issubset(valid)
    # Heuristic should infer these from the wording.
    assert "web_search" in body["tools"]
    assert "file_write" in body["tools"]


async def test_draft_agent_requires_description(client: AsyncClient) -> None:
    resp = await client.post("/api/v1/assistant/draft-agent", json={"description": ""})
    assert resp.status_code == 422  # min_length=1
