from __future__ import annotations

import re
import uuid
from collections import defaultdict, deque
from dataclasses import dataclass, field
from typing import Any

from app.models import Workflow as WorkflowModel

# Workflow edge condition DSL.
#
# A workflow edge can carry an optional `condition` string. When present, the
# edge only activates if the condition evaluates true against the current
# scratchpad / inputs.
#
# Atomic operators (Phase 4):
#   None / ""                        always true
#   "not_empty:<key>"                bool(scratchpad[key]) is True
#   "empty:<key>"                    not bool(scratchpad[key])
#   "equals:<key>:<value>"           str(scratchpad[key]) == value
#   "not_equals:<key>:<value>"       str(scratchpad[key]) != value
#   "contains:<key>:<substr>"        substr in str(scratchpad[key]) (case-sensitive)
#   "icontains:<key>:<substr>"       substr in str(scratchpad[key]) (case-insensitive)
#
# Numeric + regex operators (Phase 5):
#   "gt:<key>:<n>"   "gte:<key>:<n>"   "lt:<key>:<n>"   "lte:<key>:<n>"
#       float(scratchpad[key]) compared to float(n). If either side can't
#       parse as a float, the comparison is False.
#   "matches:<key>:<regex>"     re.search(regex, str(scratchpad[key])) is not None
#
# Boolean combinators (Phase 5) — parenthesised, top-level only is recursive:
#   "and(<cond>, <cond>[, ...])"     all children true
#   "or(<cond>, <cond>[, ...])"      any child true
#   "not(<cond>)"                    invert
#   Whitespace around commas is allowed. Children may themselves be combinators.
#
# Anything else raises ValueError so authoring mistakes surface loudly.

_ATOM_OPS = (
    "not_empty",
    "empty",
    "equals",
    "not_equals",
    "contains",
    "icontains",
    "gt",
    "gte",
    "lt",
    "lte",
    "matches",
)
_CONDITION_RE = re.compile(
    rf"^(?P<op>{'|'.join(_ATOM_OPS)}):(?P<rest>.+)$",
    re.DOTALL,
)
_COMBINATOR_RE = re.compile(r"^(?P<op>and|or|not)\((?P<body>.*)\)$", re.DOTALL)
_TEMPLATE_RE = re.compile(r"{{\s*(?P<expr>[a-zA-Z_][a-zA-Z0-9_.]*)\s*}}")


@dataclass(slots=True)
class NodeSpec:
    id: str
    agent_id: uuid.UUID
    input_template: str = "{{ inputs.text }}"


@dataclass(slots=True)
class EdgeSpec:
    source: str
    target: str
    condition: str | None = None


@dataclass(slots=True)
class WorkflowSpec:
    id: uuid.UUID
    name: str
    description: str
    nodes: list[NodeSpec] = field(default_factory=list)
    edges: list[EdgeSpec] = field(default_factory=list)

    @classmethod
    def from_model(cls, m: WorkflowModel) -> WorkflowSpec:
        definition = m.definition or {}
        raw_nodes = definition.get("nodes") or []
        raw_edges = definition.get("edges") or []
        nodes: list[NodeSpec] = []
        for n in raw_nodes:
            if not isinstance(n, dict):
                continue
            nid = n.get("id")
            agent_raw = n.get("agent_id")
            if not isinstance(nid, str) or not isinstance(agent_raw, str):
                raise ValueError(f"invalid node spec: {n!r}")
            agent_uuid = uuid.UUID(agent_raw)
            template = n.get("input") or n.get("input_template") or "{{ inputs.text }}"
            if not isinstance(template, str):
                raise ValueError(f"node {nid} input must be a string")
            nodes.append(NodeSpec(id=nid, agent_id=agent_uuid, input_template=template))
        edges: list[EdgeSpec] = []
        for e in raw_edges:
            if not isinstance(e, dict):
                continue
            src = e.get("source")
            tgt = e.get("target")
            if not isinstance(src, str) or not isinstance(tgt, str):
                raise ValueError(f"invalid edge spec: {e!r}")
            cond_raw = e.get("condition")
            cond = cond_raw if isinstance(cond_raw, str) and cond_raw.strip() else None
            edges.append(EdgeSpec(source=src, target=tgt, condition=cond))
        return cls(
            id=m.id,
            name=m.name,
            description=m.description,
            nodes=nodes,
            edges=edges,
        )

    def validate(self) -> None:
        if not self.nodes:
            raise ValueError("workflow must declare at least one node")
        node_ids = {n.id for n in self.nodes}
        if len(node_ids) != len(self.nodes):
            raise ValueError("duplicate node ids in workflow")
        for e in self.edges:
            if e.source not in node_ids:
                raise ValueError(f"edge source '{e.source}' is not a node")
            if e.target not in node_ids:
                raise ValueError(f"edge target '{e.target}' is not a node")
            if e.condition is not None:
                # Parse-check the condition up front.
                evaluate_condition(e.condition, scratchpad={}, inputs={}, dry_run=True)
        # Cycle check via topo sort.
        topological_order(self.nodes, self.edges)


def topological_order(nodes: list[NodeSpec], edges: list[EdgeSpec]) -> list[str]:
    """Kahn's algorithm. Raises ValueError on cycles."""
    indeg: dict[str, int] = {n.id: 0 for n in nodes}
    adj: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        adj[e.source].append(e.target)
        indeg[e.target] += 1
    queue: deque[str] = deque(nid for nid, d in indeg.items() if d == 0)
    order: list[str] = []
    while queue:
        nid = queue.popleft()
        order.append(nid)
        for nxt in adj[nid]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                queue.append(nxt)
    if len(order) != len(nodes):
        raise ValueError("workflow graph has a cycle")
    return order


def evaluate_condition(
    expr: str | None,
    *,
    scratchpad: dict[str, Any],
    inputs: dict[str, Any],
    dry_run: bool = False,
) -> bool:
    """Evaluate a condition expression.

    Supports the atomic operators listed at the top of this module plus the
    boolean combinators ``and(..)``, ``or(..)``, ``not(..)``.

    When ``dry_run`` is true, returns True if the expression *parses*; this
    lets callers validate authoring without sample data.
    """
    if expr is None or not expr.strip():
        return True
    return _eval(expr.strip(), scratchpad=scratchpad, inputs=inputs, dry_run=dry_run)


def _eval(
    expr: str,
    *,
    scratchpad: dict[str, Any],
    inputs: dict[str, Any],
    dry_run: bool,
) -> bool:
    combo = _COMBINATOR_RE.match(expr)
    if combo is not None:
        op = combo.group("op")
        children = _split_args(combo.group("body"))
        if op == "not":
            if len(children) != 1:
                raise ValueError(f"not(..) takes exactly one child: {expr!r}")
            inner = _eval(children[0], scratchpad=scratchpad, inputs=inputs, dry_run=dry_run)
            return True if dry_run else not inner
        if not children:
            raise ValueError(f"{op}(..) requires at least one child: {expr!r}")
        results = [
            _eval(c, scratchpad=scratchpad, inputs=inputs, dry_run=dry_run)
            for c in children
        ]
        if dry_run:
            return True
        return all(results) if op == "and" else any(results)

    m = _CONDITION_RE.match(expr)
    if m is None:
        raise ValueError(f"invalid condition expression: {expr!r}")
    op = m.group("op")
    rest = m.group("rest")

    if op in ("not_empty", "empty"):
        key = rest.strip()
        if dry_run:
            return True
        value = _lookup(scratchpad, inputs, key)
        truthy = bool(value)
        return truthy if op == "not_empty" else not truthy

    if ":" not in rest:
        raise ValueError(f"condition {op!r} requires '<key>:<value>': {expr!r}")
    key, rhs = rest.split(":", 1)
    key = key.strip()
    if dry_run:
        # For regex, still parse-check so bad patterns surface at create time.
        if op == "matches":
            try:
                re.compile(rhs)
            except re.error as exc:
                raise ValueError(f"invalid regex in {expr!r}: {exc}") from exc
        return True

    value = _lookup(scratchpad, inputs, key)
    lhs = "" if value is None else str(value)

    if op == "equals":
        return lhs == rhs
    if op == "not_equals":
        return lhs != rhs
    if op == "contains":
        return rhs in lhs
    if op == "icontains":
        return rhs.lower() in lhs.lower()
    if op == "matches":
        try:
            return re.search(rhs, lhs) is not None
        except re.error:
            return False
    if op in ("gt", "gte", "lt", "lte"):
        try:
            lhs_n = float(lhs)
            rhs_n = float(rhs)
        except (TypeError, ValueError):
            return False
        if op == "gt":
            return lhs_n > rhs_n
        if op == "gte":
            return lhs_n >= rhs_n
        if op == "lt":
            return lhs_n < rhs_n
        return lhs_n <= rhs_n
    raise ValueError(f"unhandled condition op: {op!r}")


def _split_args(body: str) -> list[str]:
    """Split a comma-separated list of conditions while respecting nested
    parens. ``and(equals:k:hi, or(gt:n:5, equals:s:x))`` splits cleanly."""
    out: list[str] = []
    depth = 0
    buf: list[str] = []
    for ch in body:
        if ch == "(":
            depth += 1
            buf.append(ch)
        elif ch == ")":
            depth -= 1
            if depth < 0:
                raise ValueError(f"unbalanced parens in: {body!r}")
            buf.append(ch)
        elif ch == "," and depth == 0:
            piece = "".join(buf).strip()
            if piece:
                out.append(piece)
            buf = []
        else:
            buf.append(ch)
    if depth != 0:
        raise ValueError(f"unbalanced parens in: {body!r}")
    tail = "".join(buf).strip()
    if tail:
        out.append(tail)
    return out


def render_template(
    template: str,
    *,
    scratchpad: dict[str, Any],
    inputs: dict[str, Any],
) -> str:
    """Replace ``{{ scratchpad.X }}`` and ``{{ inputs.X }}`` tokens. Missing
    lookups become an empty string. No expressions, no loops, no filters."""

    def replace(match: re.Match[str]) -> str:
        expr = match.group("expr")
        if "." not in expr:
            return ""
        ns, _, key = expr.partition(".")
        source = scratchpad if ns == "scratchpad" else inputs if ns == "inputs" else None
        if source is None:
            return ""
        value = source.get(key)
        return "" if value is None else str(value)

    return _TEMPLATE_RE.sub(replace, template)


def _lookup(scratchpad: dict[str, Any], inputs: dict[str, Any], key: str) -> Any:
    """Resolve `scratchpad.X` / `inputs.X` / bare key (scratchpad first)."""
    if "." in key:
        ns, _, sub = key.partition(".")
        if ns == "scratchpad":
            return scratchpad.get(sub)
        if ns == "inputs":
            return inputs.get(sub)
        return None
    return scratchpad.get(key, inputs.get(key))
