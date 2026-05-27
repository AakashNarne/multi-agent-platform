from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any, ClassVar

from app.core.config import settings
from app.tools.base import ToolBase, ToolResult

MAX_WRITE_BYTES = 1_000_000


class FileWriteTool(ToolBase):
    name: ClassVar[str] = "file_write"
    description: ClassVar[str] = (
        "Write UTF-8 text to a file inside the agent's workspace directory. "
        "Paths are resolved relative to the workspace; '..' and absolute paths are rejected. "
        "Parent directories are created."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "path": {"type": "string", "description": "Relative path inside the workspace."},
            "content": {"type": "string", "description": "UTF-8 text to write."},
            "append": {
                "type": "boolean",
                "description": "If true, append; otherwise overwrite.",
                "default": False,
            },
        },
        "required": ["path", "content"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        raw = kwargs.get("path", "").strip()
        content = kwargs.get("content")
        if not raw:
            return ToolResult(ok=False, output="", error="path is required")
        if not isinstance(content, str):
            return ToolResult(ok=False, output="", error="content must be a string")

        encoded = content.encode("utf-8")
        if len(encoded) > MAX_WRITE_BYTES:
            return ToolResult(
                ok=False,
                output="",
                error=f"content exceeds {MAX_WRITE_BYTES} bytes",
            )

        try:
            target = _resolve_safe(raw, agent_id)
        except ValueError as exc:
            return ToolResult(ok=False, output="", error=str(exc))

        append = bool(kwargs.get("append", False))
        mode = "ab" if append else "wb"

        def _write() -> None:
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open(mode) as fh:
                fh.write(encoded)

        try:
            await asyncio.to_thread(_write)
        except OSError as exc:
            return ToolResult(ok=False, output="", error=f"write failed: {exc}")

        return ToolResult(
            ok=True,
            output=f"wrote {len(encoded)} bytes to {target.relative_to(settings.workspace_path)}",
            metadata={
                "path": str(target.relative_to(settings.workspace_path)),
                "bytes": len(encoded),
                "append": append,
            },
        )


def _resolve_safe(raw: str, agent_id: str | None) -> Path:
    if Path(raw).is_absolute():
        raise ValueError("absolute paths are not allowed")
    root = settings.workspace_path
    if agent_id:
        root = root / f"agent_{agent_id}"
        root.mkdir(parents=True, exist_ok=True)
    candidate = (root / raw).resolve()
    if not str(candidate).startswith(str(root.resolve())):
        raise ValueError("path escapes the workspace")
    return candidate
