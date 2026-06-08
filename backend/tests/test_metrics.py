from __future__ import annotations

from httpx import AsyncClient


async def test_metrics_endpoint_returns_200(client: AsyncClient) -> None:
    r = await client.get("/api/v1/metrics")
    assert r.status_code == 200


async def test_metrics_content_type_is_prometheus(client: AsyncClient) -> None:
    r = await client.get("/api/v1/metrics")
    assert "text/plain" in r.headers.get("content-type", "")


async def test_metrics_contains_http_requests_total(client: AsyncClient) -> None:
    # Trigger at least one request so the counter is non-zero.
    await client.get("/api/v1/health")
    r = await client.get("/api/v1/metrics")
    assert r.status_code == 200
    assert b"http_requests_total" in r.content


async def test_metrics_declares_expected_series(client: AsyncClient) -> None:
    r = await client.get("/api/v1/metrics")
    body = r.text
    for name in (
        "http_requests_total",
        "http_request_duration_seconds",
        "agent_runs_total",
        "workflow_runs_total",
        "llm_tokens_total",
        "orders_total",
    ):
        assert name in body, f"expected metric '{name}' missing from /metrics output"
