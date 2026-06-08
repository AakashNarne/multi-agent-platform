from __future__ import annotations

import asyncio
from typing import Any, ClassVar

from app.core.config import settings
from app.core.sandbox import SandboxViolation, resolve_path
from app.tools.base import ToolBase, ToolResult

MAX_READ_BYTES = 1_000_000


class FileReadTool(ToolBase):
    name: ClassVar[str] = "file_read"
    description: ClassVar[str] = (
        "Read a UTF-8 text file from the agent's workspace directory. "
        "Paths are resolved relative to the workspace; '..' and absolute paths are rejected."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "path": {
                "type": "string",
                "description": "Relative path inside the workspace.",
            }
        },
        "required": ["path"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        raw = kwargs.get("path", "").strip()
        if not raw:
            return ToolResult(ok=False, output="", error="path is required")

        try:
            target = resolve_path(raw, agent_id)
        except SandboxViolation as exc:
            return ToolResult(ok=False, output="", error=str(exc))

        if not target.exists():
            return ToolResult(ok=False, output="", error="file not found")
        if not target.is_file():
            return ToolResult(ok=False, output="", error="not a regular file")

        try:
            data = await asyncio.to_thread(target.read_bytes)
        except OSError as exc:
            return ToolResult(ok=False, output="", error=f"read failed: {exc}")

        truncated = len(data) > MAX_READ_BYTES
        body = data[:MAX_READ_BYTES].decode("utf-8", errors="replace")
        return ToolResult(
            ok=True,
            output=body,
            metadata={
                "path": str(target.relative_to(settings.workspace_path)),
                "bytes": min(len(data), MAX_READ_BYTES),
                "truncated": truncated,
            },
        )
