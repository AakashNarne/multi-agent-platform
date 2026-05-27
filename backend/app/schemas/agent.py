from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class AgentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=200)
    goals: str = ""
    instructions: str = ""
    tools: list[str] = Field(default_factory=list)
    memory_config: dict[str, Any] = Field(default_factory=dict)
    llm_config: dict[str, Any] = Field(default_factory=dict)


class AgentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    role: str
    goals: str
    instructions: str
    tools: list[str]
    memory_config: dict[str, Any]
    llm_config: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class AgentRunRequest(BaseModel):
    input: str = Field(min_length=1)


class AgentRunResponse(BaseModel):
    run_id: uuid.UUID
    status: str
    output: str
    tokens_in: int
    tokens_out: int
    error: str | None = None
