from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class AgentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=200)
    goals: str = ""
    instructions: str = ""
    tools: list[str] = Field(default_factory=list)
    memory_config: dict[str, Any] = Field(default_factory=dict)
    llm_config: dict[str, Any] = Field(default_factory=dict)


class AgentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    role: str | None = Field(default=None, min_length=1, max_length=200)
    goals: str | None = None
    instructions: str | None = None
    tools: list[str] | None = None
    memory_config: dict[str, Any] | None = None
    llm_config: dict[str, Any] | None = None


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


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AgentRunRequest(BaseModel):
    input: str = Field(min_length=1)
    # Prior conversation turns, oldest first, for multi-turn chat. The latest
    # user message is `input`; `history` is everything before it. Context-only:
    # not re-persisted to this run's message log.
    history: list[ChatTurn] = Field(default_factory=list)


class AgentRunResponse(BaseModel):
    run_id: uuid.UUID
    status: str
    output: str
    tokens_in: int
    tokens_out: int
    error: str | None = None


class ProviderOption(BaseModel):
    provider: str
    model: str


class ToolInfo(BaseModel):
    name: str
    description: str


class AgentConfigDefaults(BaseModel):
    """What the create form needs to render sane defaults: the provider/model a
    new agent runs with when `llm_config` is left empty, the providers the
    install can actually use, and the registered tools."""

    provider: str
    model: str
    enabled_providers: list[ProviderOption]
    tools: list[ToolInfo]


class MemoryRead(BaseModel):
    id: uuid.UUID
    content: str
    metadata: dict[str, Any]
    created_at: datetime


class ProviderOption(BaseModel):
    provider: str
    model: str


class ToolInfo(BaseModel):
    name: str
    description: str


class AgentConfigDefaults(BaseModel):
    provider: str
    model: str
    enabled_providers: list[ProviderOption] = Field(default_factory=list)
    tools: list[ToolInfo] = Field(default_factory=list)
