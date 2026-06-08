from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ListingType = Literal["agent_template", "workflow_template"]
ListingStatus = Literal["draft", "pending", "approved", "rejected"]

_SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def _validate_slug(value: str) -> str:
    if not _SLUG_RE.match(value):
        raise ValueError(
            "slug must be lowercase letters / digits, hyphen-separated, "
            "no leading/trailing/double hyphens",
        )
    return value


class ListingCreate(BaseModel):
    seller_user_id: uuid.UUID
    type: ListingType
    name: str = Field(min_length=1, max_length=120)
    slug: str = Field(min_length=3, max_length=80)
    description: str = ""
    price_cents: int = Field(ge=0)
    currency: str = Field(default="usd", min_length=3, max_length=3)
    template_data: dict[str, Any] = Field(default_factory=dict)

    @field_validator("slug")
    @classmethod
    def _slug(cls, v: str) -> str:
        return _validate_slug(v)


class ListingUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    price_cents: int | None = Field(default=None, ge=0)
    status: ListingStatus | None = None
    template_data: dict[str, Any] | None = None


class ListingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    seller_user_id: uuid.UUID
    type: str
    name: str
    slug: str
    description: str
    price_cents: int
    currency: str
    template_data: dict[str, Any]
    status: str
    created_at: datetime
    updated_at: datetime
