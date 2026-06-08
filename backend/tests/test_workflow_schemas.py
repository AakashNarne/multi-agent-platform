from __future__ import annotations

import uuid

import pytest

from app.schemas.workflow import (
    WorkflowCreate,
    WorkflowEdgeIn,
    WorkflowNodeIn,
    WorkflowUpdate,
)


def _node(nid: str = "n1") -> WorkflowNodeIn:
    return WorkflowNodeIn(id=nid, agent_id=uuid.uuid4())


# -------- WorkflowCreate --------


def test_workflow_create_requires_nodes() -> None:
    with pytest.raises(ValueError, match="at least one node"):
        WorkflowCreate(name="x", nodes=[], edges=[])


def test_workflow_create_accepts_minimum_valid_shape() -> None:
    wf = WorkflowCreate(name="x", nodes=[_node()])
    assert wf.name == "x"
    assert wf.description == ""
    assert len(wf.nodes) == 1
    assert wf.edges == []


def test_workflow_create_rejects_empty_name() -> None:
    with pytest.raises(ValueError):
        WorkflowCreate(name="", nodes=[_node()])


def test_workflow_create_rejects_name_over_limit() -> None:
    with pytest.raises(ValueError):
        WorkflowCreate(name="x" * 121, nodes=[_node()])


# -------- WorkflowUpdate --------


def test_workflow_update_all_fields_optional() -> None:
    upd = WorkflowUpdate()
    assert upd.name is None
    assert upd.description is None
    assert upd.nodes is None
    assert upd.edges is None


def test_workflow_update_allows_empty_node_list_mid_edit() -> None:
    # Unlike Create, Update permits nodes=[] — the visual builder can save
    # a workflow in an intermediate state (e.g. user just deleted the only
    # node and is about to add a new one). Run-time validation re-enforces
    # the "must have at least one node" rule.
    upd = WorkflowUpdate(nodes=[])
    assert upd.nodes == []


def test_workflow_update_partial_payload() -> None:
    upd = WorkflowUpdate(name="renamed")
    assert upd.name == "renamed"
    assert upd.description is None
    assert upd.nodes is None


def test_workflow_update_distinguishes_explicit_empty_from_omitted() -> None:
    # description="" is "clear it", description=None is "leave alone".
    cleared = WorkflowUpdate(description="")
    omitted = WorkflowUpdate()
    assert cleared.description == ""
    assert omitted.description is None


def test_workflow_update_accepts_full_graph() -> None:
    upd = WorkflowUpdate(
        nodes=[_node("a"), _node("b")],
        edges=[WorkflowEdgeIn(source="a", target="b", condition="not_empty:a")],
    )
    assert upd.nodes is not None and len(upd.nodes) == 2
    assert upd.edges is not None and upd.edges[0].condition == "not_empty:a"


def test_workflow_update_rejects_empty_name_when_provided() -> None:
    with pytest.raises(ValueError):
        WorkflowUpdate(name="")
