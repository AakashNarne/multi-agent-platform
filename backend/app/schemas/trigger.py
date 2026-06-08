from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class TriggerCreate(BaseModel):
    workflow_id: uuid.UUID
    name: str = Field(min_length=1, max_length=120)
    type: Literal["cron", "webhook"]
    enabled: bool = True
    # For cron: {"expression": "0 9 * * 1-5", "timezone": "Asia/Kolkata",
    #            "inputs": {...}}
    # For webhook: {"inputs": {...}}  (token is server-generated)
    config: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _validate_config(self) -> TriggerCreate:
        if self.type == "cron":
            expr = self.config.get("expression")
            if not isinstance(expr, str) or not expr.strip():
                raise ValueError("cron trigger requires config.expression")
        return self


class TriggerUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    enabled: bool | None = None
    config: dict[str, Any] | None = None


class TriggerRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workflow_id: uuid.UUID
    name: str
    type: str
    enabled: bool
    webhook_token: str | None
    config: dict[str, Any]
    last_fired_at: datetime | None
    created_at: datetime
    updated_at: datetime


class TriggerFireResponse(BaseModel):
    run_id: uuid.UUID
    status: str


class SchedulerStatus(BaseModel):
    running: bool
    jobs: list[dict[str, Any]]
