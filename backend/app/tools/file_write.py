from __future__ import annotations

import asyncio
from typing import Any, ClassVar

from app.core.config import settings
from app.core.sandbox import SandboxViolation, resolve_path
from app.tools.base import ToolBase, ToolResult


class FileWriteTool(ToolBase):
    name: ClassVar[str] = "file_write"
    description: ClassVar[str] = (
        "Write UTF-8 text to a file inside the agent's workspace directory. "
        "Paths are resolved relative to the workspace; '..' and absolute paths are rejected. "
        "Symlink targets and paths outside the workspace are denied. "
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
        max_bytes = settings.sandbox_max_file_write_bytes
        if len(encoded) > max_bytes:
            return ToolResult(
                ok=False,
                output="",
                error=f"content exceeds {max_bytes} bytes",
            )

        try:
            target = resolve_path(raw, agent_id)
        except SandboxViolation as exc:
            return ToolResult(ok=False, output="", error=str(exc))

        if target.exists() and target.is_symlink():
            return ToolResult(ok=False, output="", error="writing to symlinks is not allowed")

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
