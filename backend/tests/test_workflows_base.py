from __future__ import annotations

import uuid

import pytest

from app.workflows.base import (
    EdgeSpec,
    NodeSpec,
    WorkflowSpec,
    evaluate_condition,
    render_template,
    topological_order,
)


def _node(nid: str) -> NodeSpec:
    return NodeSpec(id=nid, agent_id=uuid.uuid4())


# -------- topological_order --------


def test_topo_single_node_no_edges() -> None:
    nodes = [_node("a")]
    assert topological_order(nodes, []) == ["a"]


def test_topo_chain() -> None:
    nodes = [_node("a"), _node("b"), _node("c")]
    edges = [EdgeSpec("a", "b"), EdgeSpec("b", "c")]
    assert topological_order(nodes, edges) == ["a", "b", "c"]


def test_topo_diamond_preserves_partial_order() -> None:
    nodes = [_node("a"), _node("b"), _node("c"), _node("d")]
    edges = [
        EdgeSpec("a", "b"),
        EdgeSpec("a", "c"),
        EdgeSpec("b", "d"),
        EdgeSpec("c", "d"),
    ]
    order = topological_order(nodes, edges)
    assert order[0] == "a"
    assert order[-1] == "d"
    assert order.index("b") < order.index("d")
    assert order.index("c") < order.index("d")


def test_topo_rejects_cycle() -> None:
    nodes = [_node("a"), _node("b")]
    edges = [EdgeSpec("a", "b"), EdgeSpec("b", "a")]
    with pytest.raises(ValueError, match="cycle"):
        topological_order(nodes, edges)


# -------- render_template --------


def test_render_template_substitutes_inputs() -> None:
    out = render_template("hello {{ inputs.name }}", scratchpad={}, inputs={"name": "Kishore"})
    assert out == "hello Kishore"


def test_render_template_substitutes_scratchpad() -> None:
    out = render_template(
        "prior was {{ scratchpad.n1 }}",
        scratchpad={"n1": "step one output"},
        inputs={},
    )
    assert out == "prior was step one output"


def test_render_template_missing_keys_become_empty() -> None:
    out = render_template("[{{ inputs.missing }}]", scratchpad={}, inputs={})
    assert out == "[]"


def test_render_template_unknown_namespace_is_empty() -> None:
    out = render_template("[{{ bogus.x }}]", scratchpad={}, inputs={})
    assert out == "[]"


def test_render_template_multiple_substitutions() -> None:
    out = render_template(
        "{{ inputs.a }} | {{ scratchpad.b }}",
        scratchpad={"b": "two"},
        inputs={"a": "one"},
    )
    assert out == "one | two"


# -------- evaluate_condition --------


def test_evaluate_condition_none_is_true() -> None:
    assert evaluate_condition(None, scratchpad={}, inputs={}) is True
    assert evaluate_condition("", scratchpad={}, inputs={}) is True


def test_evaluate_condition_not_empty() -> None:
    assert evaluate_condition("not_empty:k", scratchpad={"k": "v"}, inputs={}) is True
    assert evaluate_condition("not_empty:k", scratchpad={"k": ""}, inputs={}) is False
    assert evaluate_condition("not_empty:k", scratchpad={}, inputs={}) is False


def test_evaluate_condition_empty_inverse_of_not_empty() -> None:
    assert evaluate_condition("empty:k", scratchpad={"k": ""}, inputs={}) is True
    assert evaluate_condition("empty:k", scratchpad={"k": "v"}, inputs={}) is False


def test_evaluate_condition_equals() -> None:
    assert evaluate_condition("equals:k:hi", scratchpad={"k": "hi"}, inputs={}) is True
    assert evaluate_condition("equals:k:hi", scratchpad={"k": "no"}, inputs={}) is False


def test_evaluate_condition_not_equals() -> None:
    assert evaluate_condition("not_equals:k:hi", scratchpad={"k": "no"}, inputs={}) is True
    assert evaluate_condition("not_equals:k:hi", scratchpad={"k": "hi"}, inputs={}) is False


def test_evaluate_condition_contains_case_sensitive() -> None:
    assert evaluate_condition("contains:k:abc", scratchpad={"k": "xxxabcxxx"}, inputs={}) is True
    assert evaluate_condition("contains:k:abc", scratchpad={"k": "xxxABCxxx"}, inputs={}) is False


def test_evaluate_condition_icontains() -> None:
    assert evaluate_condition("icontains:k:ABC", scratchpad={"k": "xxxabcxxx"}, inputs={}) is True


def test_evaluate_condition_invalid_op_raises() -> None:
    with pytest.raises(ValueError):
        evaluate_condition("does_not_exist:k:v", scratchpad={}, inputs={})


def test_evaluate_condition_reads_inputs_namespace() -> None:
    assert (
        evaluate_condition(
            "equals:inputs.text:go", scratchpad={}, inputs={"text": "go"},
        )
        is True
    )


# -------- WorkflowSpec.validate --------


def test_workflow_spec_validate_rejects_empty_nodes() -> None:
    spec = WorkflowSpec(id=uuid.uuid4(), name="x", description="", nodes=[], edges=[])
    with pytest.raises(ValueError, match="at least one node"):
        spec.validate()


def test_workflow_spec_validate_rejects_duplicate_ids() -> None:
    a, b = _node("a"), _node("a")
    spec = WorkflowSpec(
        id=uuid.uuid4(), name="x", description="", nodes=[a, b], edges=[],
    )
    with pytest.raises(ValueError, match="duplicate"):
        spec.validate()


def test_workflow_spec_validate_rejects_dangling_edge() -> None:
    spec = WorkflowSpec(
        id=uuid.uuid4(),
        name="x",
        description="",
        nodes=[_node("a")],
        edges=[EdgeSpec("a", "ghost")],
    )
    with pytest.raises(ValueError, match="edge target"):
        spec.validate()


def test_workflow_spec_validate_accepts_well_formed_dag() -> None:
    spec = WorkflowSpec(
        id=uuid.uuid4(),
        name="x",
        description="",
        nodes=[_node("a"), _node("b")],
        edges=[EdgeSpec("a", "b", condition="not_empty:scratchpad.a")],
    )
    spec.validate()  # does not raise


# -------- Phase 5: numeric / regex atomic ops --------


def test_evaluate_condition_gt_numeric() -> None:
    assert evaluate_condition("gt:n:5", scratchpad={"n": 10}, inputs={}) is True
    assert evaluate_condition("gt:n:5", scratchpad={"n": 5}, inputs={}) is False
    assert evaluate_condition("gt:n:5", scratchpad={"n": 3}, inputs={}) is False


def test_evaluate_condition_gte_lt_lte_numeric() -> None:
    assert evaluate_condition("gte:n:5", scratchpad={"n": 5}, inputs={}) is True
    assert evaluate_condition("lt:n:5", scratchpad={"n": 4}, inputs={}) is True
    assert evaluate_condition("lte:n:5", scratchpad={"n": 5}, inputs={}) is True


def test_evaluate_condition_numeric_falls_back_to_false_on_non_numeric() -> None:
    # Non-numeric LHS or RHS must return False rather than raise — keeps the
    # condition robust against scratchpad shape drift.
    assert evaluate_condition("gt:n:5", scratchpad={"n": "abc"}, inputs={}) is False


def test_evaluate_condition_matches_regex() -> None:
    assert evaluate_condition("matches:k:^hello", scratchpad={"k": "hello world"}, inputs={}) is True
    assert evaluate_condition("matches:k:^hello", scratchpad={"k": "x hello"}, inputs={}) is False


def test_evaluate_condition_matches_invalid_regex_returns_false() -> None:
    # Invalid regex at evaluate time returns False; at dry_run time it raises so
    # authoring mistakes surface on workflow create.
    assert evaluate_condition("matches:k:[", scratchpad={"k": "x"}, inputs={}) is False
    with pytest.raises(ValueError):
        evaluate_condition("matches:k:[", scratchpad={"k": "x"}, inputs={}, dry_run=True)


# -------- Phase 5: boolean combinators --------


def test_evaluate_condition_and_combinator() -> None:
    expr = "and(not_empty:a, equals:b:hi)"
    assert evaluate_condition(expr, scratchpad={"a": "x", "b": "hi"}, inputs={}) is True
    assert evaluate_condition(expr, scratchpad={"a": "x", "b": "no"}, inputs={}) is False
    assert evaluate_condition(expr, scratchpad={"a": "", "b": "hi"}, inputs={}) is False


def test_evaluate_condition_or_combinator() -> None:
    expr = "or(equals:b:hi, equals:b:hello)"
    assert evaluate_condition(expr, scratchpad={"b": "hi"}, inputs={}) is True
    assert evaluate_condition(expr, scratchpad={"b": "hello"}, inputs={}) is True
    assert evaluate_condition(expr, scratchpad={"b": "bye"}, inputs={}) is False


def test_evaluate_condition_not_combinator() -> None:
    assert evaluate_condition("not(equals:k:hi)", scratchpad={"k": "no"}, inputs={}) is True
    assert evaluate_condition("not(equals:k:hi)", scratchpad={"k": "hi"}, inputs={}) is False


def test_evaluate_condition_nested_combinators() -> None:
    expr = "and(or(equals:env:prod, equals:env:stage), gt:retries:0)"
    assert (
        evaluate_condition(expr, scratchpad={"env": "prod", "retries": 2}, inputs={}) is True
    )
    assert (
        evaluate_condition(expr, scratchpad={"env": "dev", "retries": 2}, inputs={}) is False
    )
    assert (
        evaluate_condition(expr, scratchpad={"env": "prod", "retries": 0}, inputs={}) is False
    )


def test_evaluate_condition_not_requires_single_child() -> None:
    with pytest.raises(ValueError, match="exactly one child"):
        evaluate_condition("not(equals:k:hi, equals:k:bye)", scratchpad={}, inputs={})


def test_evaluate_condition_combinator_requires_at_least_one_child() -> None:
    with pytest.raises(ValueError, match="at least one child"):
        evaluate_condition("and()", scratchpad={}, inputs={})


def test_evaluate_condition_unbalanced_parens_raises() -> None:
    with pytest.raises(ValueError, match="invalid condition"):
        evaluate_condition("and(equals:k:hi", scratchpad={}, inputs={})


def test_evaluate_condition_dry_run_validates_nested() -> None:
    # Should parse without sample data.
    assert (
        evaluate_condition(
            "and(equals:env:prod, or(gt:n:5, matches:s:foo))",
            scratchpad={}, inputs={}, dry_run=True,
        )
        is True
    )
