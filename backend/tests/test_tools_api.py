from __future__ import annotations

from httpx import AsyncClient


async def test_tools_endpoint_lists_builtins(client: AsyncClient) -> None:
    response = await client.get("/api/v1/tools")
    assert response.status_code == 200
    body = response.json()
    names = {t["name"] for t in body}
    assert names == {
        "web_search",
        "http_fetch",
        "file_read",
        "file_write",
        "python_exec",
        "sql_query",
        "mcp_call",
    }
    for entry in body:
        assert "description" in entry
        assert "parameters" in entry
        assert entry["parameters"]["type"] == "object"
