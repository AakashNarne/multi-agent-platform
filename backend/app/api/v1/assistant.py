from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter

from app.core.logging import get_logger
from app.llm.base import LLMMessage
from app.llm.factory import get_provider
from app.schemas.assistant import DraftAgentRequest, DraftAgentResponse
from app.tools import list_tools

router = APIRouter(prefix="/assistant", tags=["assistant"])
log = get_logger(__name__)

_SYSTEM_TEMPLATE = """You configure agents for a self-hosted multi-agent platform.
Given a plain-English description, design ONE agent.

Return ONLY a single JSON object, no prose, no code fences, with exactly these keys:
- "name": short title-case name (max 60 chars), e.g. "Support Triage Agent"
- "role": one concise sentence describing the agent's job (max 200 chars)
- "goals": 1-3 short sentences on what success looks like
- "instructions": a clear system prompt the agent will run with (plain text, UNDER 400 WORDS), organized as short Role / Goals / Instructions sections
- "tools": an array of tool names chosen ONLY from the Available tools list below; [] if none fit
- "notes": one short sentence to the user about choices or missing info

Rules:
- Never invent tool names. Only use names from the Available tools list verbatim.
- Pick the smallest set of tools the task actually needs.
- Keep instructions specific and actionable, under 400 words; do not mention these rules.
- Do not choose or mention a model or provider; the platform supplies that.

Available tools:
{tools}
"""

# Generic descriptions that carry no task signal. A draft built from these
# would be a broken shell, so we ask for specifics instead of saving one.
_VAGUE_PHRASES = frozenset(
    {
        "build me an ai",
        "build an ai",
        "make an ai",
        "make me an ai",
        "create an ai",
        "an ai",
        "ai agent",
        "an ai agent",
        "make an agent",
        "build an agent",
        "create an agent",
        "a bot",
        "chatbot",
        "do stuff",
        "help me",
        "something cool",
        "anything",
    }
)

_CLARIFY_MESSAGE = (
    "That description is too vague to design a reliable agent. Tell me: (1) the "
    "specific task it should do, (2) the inputs it works from and the output you "
    "want, and (3) any data sources or tools it needs (e.g. web search, a file, a "
    "database)."
)


def _is_vague(description: str) -> bool:
    normalized = description.strip().lower().rstrip(".!?").strip()
    words = re.findall(r"[a-z0-9]+", normalized)
    if len(words) < 4:
        return True
    return normalized in _VAGUE_PHRASES

# Keyword -> tool name hints for the deterministic fallback (stub provider or
# unparseable LLM output). Conservative: only adds a tool on a clear signal.
_TOOL_HINTS: dict[str, tuple[str, ...]] = {
    "web_search": ("search", "google", "web", "look up", "research", "find online"),
    "http_fetch": ("fetch", "url", "http", "scrape", "webpage", "website", "api"),
    "file_read": ("read file", "open file", "read a file", "load file", "ingest"),
    "file_write": ("write file", "save", "export", "write a file", "generate file"),
    "python_exec": ("python", "compute", "calculate", "script", "transform", "parse data"),
    "sql_query": ("sql", "database", "query the", "table", "select ", "postgres", "rows"),
}


@router.post("/draft-agent", response_model=DraftAgentResponse)
async def draft_agent(payload: DraftAgentRequest) -> DraftAgentResponse:
    """Turn a plain-English description into a draft agent config. Uses the
    configured LLM; on the stub provider (or any unparseable response) it falls
    back to a deterministic heuristic so the flow works offline."""
    available = {t.name: t.description for t in list_tools()}
    description = payload.description.strip()

    if _is_vague(description):
        return DraftAgentResponse(
            source="clarify", needs_clarification=True, notes=_CLARIFY_MESSAGE
        )

    tools_block = "\n".join(f"- {name}: {desc}" for name, desc in available.items())
    messages = [
        LLMMessage(role="system", content=_SYSTEM_TEMPLATE.format(tools=tools_block)),
        LLMMessage(role="user", content=description),
    ]

    raw = ""
    try:
        provider = get_provider(None)
        resp = await provider.complete(messages, temperature=0.2, max_tokens=900)
        raw = resp.content or ""
    except Exception as exc:  # provider misconfig / network — degrade gracefully
        log.warning("draft_agent_llm_failed", error=str(exc))

    parsed = _parse_draft(raw, set(available))
    if parsed is not None:
        return DraftAgentResponse(source="llm", **parsed)

    return _fallback_draft(description, available)


def _parse_draft(raw: str, allowed_tools: set[str]) -> dict[str, Any] | None:
    obj = _extract_json_object(raw)
    if obj is None:
        return None
    name = _clean_str(obj.get("name"), 120)
    role = _clean_str(obj.get("role"), 200)
    if not name or not role:
        return None
    tools = [t for t in _as_str_list(obj.get("tools")) if t in allowed_tools]
    return {
        "name": name,
        "role": role,
        "goals": _clean_str(obj.get("goals"), 1000),
        "instructions": _clean_str(obj.get("instructions"), 6000),
        "tools": tools,
        "llm_config": {},
        "notes": _clean_str(obj.get("notes"), 300),
    }


def _fallback_draft(description: str, available: dict[str, str]) -> DraftAgentResponse:
    lowered = description.lower()
    tools = [
        name
        for name, hints in _TOOL_HINTS.items()
        if name in available and any(h in lowered for h in hints)
    ]
    name = _derive_name(description)
    role = description if len(description) <= 200 else description[:197].rstrip() + "..."
    return DraftAgentResponse(
        name=name,
        role=role,
        goals=f"Reliably handle: {role}",
        instructions=(
            f"You are {name}. {role}\n\n"
            "Follow the user's request precisely. Use your available tools only "
            "when they are needed, and explain your result clearly."
        ),
        tools=tools,
        llm_config={},
        notes=(
            "Heuristic draft (no LLM configured, or the model returned an "
            "unparseable response). Review and refine before saving."
        ),
        source="fallback",
    )


def _derive_name(description: str) -> str:
    words = re.findall(r"[A-Za-z0-9]+", description)[:3]
    base = " ".join(w.capitalize() for w in words) if words else "New"
    name = f"{base} Agent"
    return name[:120]


def _extract_json_object(raw: str) -> dict[str, Any] | None:
    if not raw:
        return None
    text = raw.strip()
    # Strip ```json fences if present.
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, re.DOTALL)
    if fence:
        text = fence.group(1)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        parsed = json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None


def _clean_str(value: Any, max_len: int) -> str:
    if not isinstance(value, str):
        return ""
    cleaned = value.strip()
    return cleaned[:max_len]


def _as_str_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [v.strip() for v in value if isinstance(v, str) and v.strip()]
