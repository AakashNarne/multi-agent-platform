from __future__ import annotations

from httpx import AsyncClient

from app.agents.prebuilt import get_template, list_templates
from app.tools import get_tool


def test_catalog_integrity() -> None:
    templates = list_templates()
    assert len(templates) >= 8

    ids = [t.id for t in templates]
    assert len(ids) == len(set(ids)), "template ids must be unique"

    for t in templates:
        assert t.name and t.role and t.instructions and t.summary
        assert t.min_tier in ("free", "starter", "pro")
        assert t.model_tier in ("basic", "standard", "premium")
        for tool in t.tools:
            assert get_tool(tool) is not None, f"{t.id} references unknown tool '{tool}'"


def test_free_tier_agents_use_basic_model() -> None:
    # The Free-tier centerpiece: free agents must run on the basic (local) model.
    for t in list_templates():
        if t.min_tier == "free":
            assert t.model_tier == "basic"


def test_get_template() -> None:
    assert get_template("research-analyst") is not None
    assert get_template("does-not-exist") is None


async def test_templates_endpoint(client: AsyncClient) -> None:
    resp = await client.get("/api/v1/agent-templates")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) == len(list_templates())
    assert any(t["min_tier"] == "free" for t in body)
    for key in ("id", "name", "role", "tools", "min_tier", "model_tier", "category", "summary"):
        assert key in body[0]


async def test_install_unknown_template_404(client: AsyncClient) -> None:
    resp = await client.post("/api/v1/agent-templates/does-not-exist/install")
    assert resp.status_code == 404
    assert resp.json()["code"] == "template_not_found"


async def test_try_unknown_template_404(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/v1/agent-templates/does-not-exist/try",
        json={"input": "hello"},
    )
    assert resp.status_code == 404
    assert resp.json()["code"] == "template_not_found"
