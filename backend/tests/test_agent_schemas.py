from __future__ import annotations

import pytest

from app.schemas.agent import AgentCreate, AgentUpdate


def test_agent_create_requires_name_and_role() -> None:
    with pytest.raises(ValueError):
        AgentCreate(role="x")  # type: ignore[call-arg]
    with pytest.raises(ValueError):
        AgentCreate(name="x")  # type: ignore[call-arg]


def test_agent_create_rejects_empty_name() -> None:
    with pytest.raises(ValueError):
        AgentCreate(name="", role="r")


def test_agent_create_rejects_name_over_limit() -> None:
    with pytest.raises(ValueError):
        AgentCreate(name="x" * 121, role="r")


def test_agent_create_defaults_are_empty_collections() -> None:
    spec = AgentCreate(name="a", role="r")
    assert spec.goals == ""
    assert spec.instructions == ""
    assert spec.tools == []
    assert spec.memory_config == {}
    assert spec.llm_config == {}


def test_agent_update_all_fields_optional() -> None:
    # No fields required — empty PATCH is legal even if it's a no-op.
    spec = AgentUpdate()
    assert spec.name is None
    assert spec.tools is None


def test_agent_update_preserves_explicit_empty_string() -> None:
    # A caller clearing the goals field should be able to set "" — distinct
    # from "field omitted".
    spec = AgentUpdate(goals="")
    assert spec.goals == ""


def test_agent_update_preserves_explicit_empty_tool_list() -> None:
    spec = AgentUpdate(tools=[])
    assert spec.tools == []


def test_agent_update_rejects_empty_name_when_provided() -> None:
    with pytest.raises(ValueError):
        AgentUpdate(name="")


def test_agent_update_rejects_name_over_limit_when_provided() -> None:
    with pytest.raises(ValueError):
        AgentUpdate(name="x" * 121)
