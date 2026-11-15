from __future__ import annotations

import asyncio
import time
import uuid
from datetime import UTC, datetime
from typing import Any, cast

import pytest
from httpx import AsyncClient

from app.core.db import SessionLocal
from app.memory.store import MemoryStore
from app.models import Run
from app.tools.base import ToolResult
from app.tools.file_read import FileReadTool

# Stub provider is deterministic and needs no network/Ollama, so route tests
# stay fast and hermetic. See app/llm/stub.py for its echo/USE_TOOL: behaviour.
STUB_LLM_CONFIG = {"provider": "stub", "model": "stub-echo-1"}


async def _create_agent(client: AsyncClient, **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "name": "API Test Agent",
        "role": "tester",
        "instructions": "reply briefly",
        "llm_config": STUB_LLM_CONFIG,
    }
    payload.update(overrides)
    res = await client.post("/api/v1/agents", json=payload)
    assert res.status_code == 201, res.text
    return cast("dict[str, Any]", res.json())


async def _delete_agent(client: AsyncClient, agent_id: str) -> None:
    await client.delete(f"/api/v1/agents/{agent_id}")


async def _insert_run(
    *, target_id: uuid.UUID, status: str, completed: bool = False,
) -> uuid.UUID:
    async with SessionLocal() as session:
        run = Run(
            type="agent",
            target_id=target_id,
            status=status,
            trigger_type="manual",
            input={"text": "x"},
            created_at=datetime.now(UTC),
            completed_at=datetime.now(UTC) if completed else None,
        )
        session.add(run)
        await session.commit()
        await session.refresh(run)
        return run.id


async def _delete_run(run_id: uuid.UUID) -> None:
    async with SessionLocal() as session:
        run = await session.get(Run, run_id)
        if run is not None:
            await session.delete(run)
            await session.commit()


async def _wait_for_terminal(
    client: AsyncClient, run_id: str, timeout_s: float = 10.0,
) -> dict[str, Any]:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        res = await client.get(f"/api/v1/runs/{run_id}")
        body = cast("dict[str, Any]", res.json())
        if body["status"] in ("completed", "failed", "cancelled"):
            return body
        await asyncio.sleep(0.05)
    raise AssertionError(f"run {run_id} did not reach a terminal state in time")


async def test_run_agent_completes(client: AsyncClient) -> None:
    agent = await _create_agent(client)
    try:
        res = await client.post(f"/api/v1/agents/{agent['id']}/run", json={"input": "hello"})
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "pending"

        final = await _wait_for_terminal(client, body["run_id"])
        assert final["status"] == "completed"
        assert "[stub] hello" in final["output"]["content"]
    finally:
        await _delete_agent(client, agent["id"])


async def test_run_agent_404_for_unknown_agent(client: AsyncClient) -> None:
    res = await client.post(f"/api/v1/agents/{uuid.uuid4()}/run", json={"input": "hi"})
    assert res.status_code == 404
    assert res.json()["code"] == "agent_not_found"


async def test_run_agent_rejects_when_already_busy(client: AsyncClient) -> None:
    agent = await _create_agent(client)
    blocking_run_id = await _insert_run(
        target_id=uuid.UUID(agent["id"]), status="running",
    )
    try:
        res = await client.post(f"/api/v1/agents/{agent['id']}/run", json={"input": "hello"})
        assert res.status_code == 409
        assert res.json()["code"] == "agent_busy"
    finally:
        await _delete_run(blocking_run_id)
        await _delete_agent(client, agent["id"])


async def test_cancel_run_not_found(client: AsyncClient) -> None:
    res = await client.post(f"/api/v1/runs/{uuid.uuid4()}/cancel")
    assert res.status_code == 404
    assert res.json()["code"] == "run_not_found"


async def test_cancel_run_already_terminal(client: AsyncClient) -> None:
    run_id = await _insert_run(
        target_id=uuid.uuid4(), status="completed", completed=True,
    )
    try:
        res = await client.post(f"/api/v1/runs/{run_id}/cancel")
        assert res.status_code == 409
        assert res.json()["code"] == "run_already_terminal"
    finally:
        await _delete_run(run_id)


async def test_cancel_run_not_tracked_in_process(client: AsyncClient) -> None:
    """A `running` row this process didn't spawn (e.g. left over from a
    crashed prior process) can't be cancelled here — the route must return
    409, not crash or silently no-op."""
    run_id = await _insert_run(target_id=uuid.uuid4(), status="running")
    try:
        res = await client.post(f"/api/v1/runs/{run_id}/cancel")
        assert res.status_code == 409
        assert res.json()["code"] == "run_not_cancellable"
    finally:
        await _delete_run(run_id)


async def test_cancel_run_success_mid_flight(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.llm.stub import StubLLMProvider

    original_complete = StubLLMProvider.complete

    async def _slow_complete(self: StubLLMProvider, *args: Any, **kwargs: Any) -> Any:
        await asyncio.sleep(1.0)
        return await original_complete(self, *args, **kwargs)

    monkeypatch.setattr(StubLLMProvider, "complete", _slow_complete)

    agent = await _create_agent(client)
    try:
        res = await client.post(f"/api/v1/agents/{agent['id']}/run", json={"input": "hello"})
        run_id = res.json()["run_id"]

        # Give the background task a moment to reach "running" before cancelling.
        await asyncio.sleep(0.2)
        cancel_res = await client.post(f"/api/v1/runs/{run_id}/cancel")
        assert cancel_res.status_code == 202

        final = await _wait_for_terminal(client, run_id)
        assert final["status"] == "cancelled"
    finally:
        await _delete_agent(client, agent["id"])


async def test_agent_memories_crud(client: AsyncClient) -> None:
    agent = await _create_agent(client, memory_config={"enabled": True})
    try:
        async with SessionLocal() as session:
            memory_id = await MemoryStore(session).add(
                agent_id=uuid.UUID(agent["id"]),
                content="User's favorite color is blue.",
            )
            await session.commit()

        res = await client.get(f"/api/v1/agents/{agent['id']}/memories")
        assert res.status_code == 200
        memories = res.json()
        assert len(memories) == 1
        assert memories[0]["id"] == str(memory_id)
        assert memories[0]["content"] == "User's favorite color is blue."

        del_res = await client.delete(
            f"/api/v1/agents/{agent['id']}/memories/{memory_id}"
        )
        assert del_res.status_code == 204

        empty_res = await client.get(f"/api/v1/agents/{agent['id']}/memories")
        assert empty_res.json() == []
    finally:
        await _delete_agent(client, agent["id"])


async def test_clear_agent_memories(client: AsyncClient) -> None:
    agent = await _create_agent(client, memory_config={"enabled": True})
    try:
        async with SessionLocal() as session:
            store = MemoryStore(session)
            await store.add(agent_id=uuid.UUID(agent["id"]), content="fact one")
            await store.add(agent_id=uuid.UUID(agent["id"]), content="fact two")
            await session.commit()

        clear_res = await client.delete(f"/api/v1/agents/{agent['id']}/memories")
        assert clear_res.status_code == 204

        res = await client.get(f"/api/v1/agents/{agent['id']}/memories")
        assert res.json() == []
    finally:
        await _delete_agent(client, agent["id"])


async def test_delete_agent_memory_not_found(client: AsyncClient) -> None:
    agent = await _create_agent(client)
    try:
        res = await client.delete(
            f"/api/v1/agents/{agent['id']}/memories/{uuid.uuid4()}"
        )
        assert res.status_code == 404
        assert res.json()["code"] == "memory_not_found"
    finally:
        await _delete_agent(client, agent["id"])


async def test_tool_call_retried_once_on_failure(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A tool call that fails once should be retried automatically before the
    agent gives up on it — see the retry in AgentRuntime._build_graph's
    run_one_tool. Drives it through the real HTTP run endpoint using the stub
    provider's USE_TOOL:<name>:<args> trigger syntax."""
    call_count = {"n": 0}

    async def _flaky_call(self: FileReadTool, *args: Any, **kwargs: Any) -> ToolResult:
        call_count["n"] += 1
        if call_count["n"] == 1:
            return ToolResult(ok=False, output="", error="simulated transient failure")
        return ToolResult(ok=True, output="mock file contents")

    monkeypatch.setattr(FileReadTool, "call", _flaky_call)

    agent = await _create_agent(client, tools=["file_read"])
    try:
        res = await client.post(
            f"/api/v1/agents/{agent['id']}/run",
            json={"input": 'USE_TOOL:file_read:{"path": "README.md"}'},
        )
        run_id = res.json()["run_id"]
        final = await _wait_for_terminal(client, run_id)
        assert final["status"] == "completed"
        assert call_count["n"] == 2
    finally:
        await _delete_agent(client, agent["id"])
