from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class DraftAgentRequest(BaseModel):
    """A plain-English description of what the agent should do."""

    description: str = Field(min_length=1, max_length=2000)


class DraftAgentResponse(BaseModel):
    """A proposed agent configuration the user reviews and edits before saving.
    Maps onto `AgentCreate`. `source` tells the UI whether this came from the
    LLM, a deterministic fallback (stub provider / unparseable response), or a
    request for clarification when the description was too vague to design a
    reliable agent. When `needs_clarification` is true the spec fields are empty
    and `notes` holds a question for the user."""

    name: str = ""
    role: str = ""
    goals: str = ""
    instructions: str = ""
    tools: list[str] = Field(default_factory=list)
    llm_config: dict[str, Any] = Field(default_factory=dict)
    notes: str = ""
    source: Literal["llm", "fallback", "clarify"] = "llm"
    needs_clarification: bool = False
