from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class WorkflowNodePosition(BaseModel):
    x: float
    y: float


class WorkflowNodeIn(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    agent_id: uuid.UUID
    input: str = "{{ inputs.text }}"
    # Canvas coordinates from the visual builder. Stored in the definition
    # JSON so layout survives across browsers; ignored by the runtime.
    position: WorkflowNodePosition | None = None


class WorkflowEdgeIn(BaseModel):
    source: str = Field(min_length=1, max_length=64)
    target: str = Field(min_length=1, max_length=64)
    condition: str | None = None


class WorkflowCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""
    nodes: list[WorkflowNodeIn] = Field(default_factory=list)
    edges: list[WorkflowEdgeIn] = Field(default_factory=list)

    @field_validator("nodes")
    @classmethod
    def _nodes_nonempty(cls, v: list[WorkflowNodeIn]) -> list[WorkflowNodeIn]:
        if not v:
            raise ValueError("at least one node is required")
        return v


class WorkflowUpdate(BaseModel):
    """Partial update. The visual builder saves frequently — name and graph
    are independently editable, nodes is allowed to be empty during an
    in-progress edit (validation only runs on `run`)."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    nodes: list[WorkflowNodeIn] | None = None
    edges: list[WorkflowEdgeIn] | None = None


class WorkflowRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str
    definition: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class WorkflowRunRequest(BaseModel):
    inputs: dict[str, Any] = Field(default_factory=dict)


class WorkflowRunResponse(BaseModel):
    run_id: uuid.UUID
    status: str
    outputs: dict[str, str] = Field(default_factory=dict)
    skipped: list[str] = Field(default_factory=list)
    failed: list[str] = Field(default_factory=list)
    error: str | None = None
