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
- "goals": 1-3 short sentences on what success looks like (never leave this empty)
- "instructions": a clear system prompt the agent will run with (plain text)
- "tools": an array of tool names chosen ONLY from the Available tools list below; [] if none fit
- "temperature": a number 0.0-1.0 for how creative vs precise the agent's replies should be
  (low ~0.1-0.2 for factual/data/code tasks, mid ~0.4-0.6 for general assistants,
  high ~0.7-0.9 for creative writing/brainstorming)
- "notes": one short sentence to the user about choices or missing info

Rules:
- Never invent tool names. Only use names from the Available tools list verbatim.
- Pick the smallest set of tools the task actually needs.
- Keep instructions specific and actionable; do not mention these rules.

Available tools:
{tools}
"""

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

# Keyword -> temperature hints for the deterministic fallback. Checked in
# order; first match wins. Falls back to a balanced default. max_tokens is
# not user-configurable — the platform caps it server-side.
_STYLE_HINTS: tuple[tuple[tuple[str, ...], float], ...] = (
    (("creative", "story", "poem", "brainstorm", "marketing copy", "slogan"), 0.8),
    (("write a report", "long-form", "detailed report", "blog post", "article"), 0.6),
    (("sql", "database", "code", "python", "calculate", "extract data", "classify"), 0.15),
    (("summarise", "summarize", "triage", "lookup", "look up", "quick answer"), 0.2),
)
_DEFAULT_TEMPERATURE = 0.4


@router.post("/draft-agent", response_model=DraftAgentResponse)
async def draft_agent(payload: DraftAgentRequest) -> DraftAgentResponse:
    """Turn a plain-English description into a draft agent config. Uses the
    configured LLM; on the stub provider (or any unparseable response) it falls
    back to a deterministic heuristic so the flow works offline."""
    available = {t.name: t.description for t in list_tools()}
    description = payload.description.strip()

    if _is_vague(description):
        return DraftAgentResponse(
            source="clarify",
            needs_clarification=True,
            notes=(
                "That's a bit too broad to design an agent from. What should it "
                "actually do — what does it take as input, and what should it "
                "produce or act on?"
            ),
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


# Words that carry no task information on their own, so a description made of
# nothing but these ("build me an AI") describes no agent. Checked alongside
# _NAME_STOPWORDS below.
_VAGUE_FILLER = frozenset({
    "ai", "agent", "bot", "assistant", "llm", "gpt", "model", "app", "tool",
    "system", "something", "anything", "thing", "things", "stuff", "some",
    "good", "great", "nice", "cool", "best", "smart", "useful",
})


def _is_vague(description: str) -> bool:
    """True when the description has too little content to design an agent from.

    Strips filler and generic AI words; what's left has to name at least two
    real things (an action, a subject, a source, an output) before we commit to
    a draft rather than asking one clarifying question.
    """

    words = re.findall(r"[A-Za-z0-9]+", description.lower())
    content = [w for w in words if w not in _NAME_STOPWORDS and w not in _VAGUE_FILLER]
    return len(content) < 2


def _parse_draft(raw: str, allowed_tools: set[str]) -> dict[str, Any] | None:
    obj = _extract_json_object(raw)
    if obj is None:
        return None
    name = _clean_str(obj.get("name"), 120)
    role = _clean_str(obj.get("role"), 200)
    if not name or not role:
        return None
    tools = [t for t in _as_str_list(obj.get("tools")) if t in allowed_tools]
    goals = _clean_str(obj.get("goals"), 1000) or f"Reliably handle: {role}"
    instructions = _clean_str(obj.get("instructions"), 6000) or (
        f"You are {name}. {role}\n\n"
        "Follow the user's request precisely. Use your available tools only "
        "when they are needed, and explain your result clearly."
    )
    llm_config: dict[str, Any] = {}
    temperature = _clean_float(obj.get("temperature"), 0.0, 1.0)
    if temperature is not None:
        llm_config["temperature"] = temperature

    return {
        "name": name,
        "role": role,
        "goals": goals,
        "instructions": instructions,
        "tools": tools,
        "llm_config": llm_config,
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
    temperature = _DEFAULT_TEMPERATURE
    for hints, temp in _STYLE_HINTS:
        if any(h in lowered for h in hints):
            temperature = temp
            break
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
        llm_config={"temperature": temperature},
        notes=(
            "Heuristic draft (no LLM configured, or the model returned an "
            "unparseable response). Review and refine before saving."
        ),
        source="fallback",
    )


# Filler words skipped when deriving a fallback name from a free-text
# description, so "fix the login bug" -> "Login Bug Agent" rather than
# "Fix The Login Agent". Not exhaustive — just the common openers/glue words
# that would otherwise dominate the first 3 picked words.
_NAME_STOPWORDS = frozenset({
    "a", "an", "the", "to", "for", "of", "on", "in", "at", "and", "or",
    "please", "can", "you", "i", "want", "need", "would", "like", "help",
    "me", "my", "that", "this", "with", "build", "create", "make", "write",
    "should", "will", "is", "are", "be", "it", "its", "your",
})


def _derive_name(description: str) -> str:
    all_words = re.findall(r"[A-Za-z0-9]+", description)
    meaningful = [w for w in all_words if w.lower() not in _NAME_STOPWORDS]
    words = (meaningful or all_words)[:3]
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


def _clean_float(value: Any, low: float, high: float) -> float | None:
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return None
    return max(low, min(high, float(value)))


def _as_str_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [v.strip() for v in value if isinstance(v, str) and v.strip()]
