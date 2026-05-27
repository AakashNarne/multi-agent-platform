from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, ClassVar


@dataclass(slots=True)
class ToolResult:
    ok: bool
    output: str
    metadata: dict[str, Any] | None = None
    error: str | None = None


class ToolBase(ABC):
    """Base class for tools exposed to agents. Each tool has a stable name,
    a human-readable description, and a JSON schema for its arguments."""

    name: ClassVar[str]
    description: ClassVar[str]
    parameters: ClassVar[dict[str, Any]]

    @abstractmethod
    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult: ...

    def openai_schema(self) -> dict[str, Any]:
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters,
            },
        }
