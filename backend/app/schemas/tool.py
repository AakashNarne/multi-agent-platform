from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class ToolSchema(BaseModel):
    name: str
    description: str
    parameters: dict[str, Any]
