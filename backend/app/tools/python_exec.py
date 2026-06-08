from __future__ import annotations

from typing import Any, ClassVar

from app.core.config import settings
from app.core.sandbox import run_python_subprocess
from app.tools.base import ToolBase, ToolResult


class PythonExecTool(ToolBase):
    name: ClassVar[str] = "python_exec"
    description: ClassVar[str] = (
        "Execute a short Python snippet in an isolated subprocess. "
        "Captures stdout and stderr. Time- and memory-limited. "
        "Writes outside the workspace and reads of sensitive system files are blocked. "
        "No network or filesystem persistence is guaranteed."
    )
    parameters: ClassVar[dict[str, Any]] = {
        "type": "object",
        "properties": {
            "code": {"type": "string", "description": "Python source to execute."},
            "timeout_seconds": {
                "type": "integer",
                "description": "Override default wall-clock timeout.",
                "minimum": 1,
                "maximum": 60,
            },
        },
        "required": ["code"],
    }

    async def call(self, *, agent_id: str | None = None, **kwargs: Any) -> ToolResult:
        code = kwargs.get("code")
        if not isinstance(code, str) or not code.strip():
            return ToolResult(ok=False, output="", error="code must be a non-empty string")

        timeout = int(kwargs.get("timeout_seconds") or settings.python_exec_timeout_seconds)
        timeout = max(1, min(60, timeout))
        mem_mb = settings.python_exec_max_memory_mb

        cwd = settings.workspace_path
        if agent_id:
            cwd = cwd / f"agent_{agent_id}"
            cwd.mkdir(parents=True, exist_ok=True)

        ok, stdout, stderr, returncode = await run_python_subprocess(
            code,
            timeout_seconds=timeout,
            mem_mb=mem_mb,
            cwd=cwd,
        )

        return ToolResult(
            ok=ok,
            output=stdout,
            metadata={"returncode": returncode, "stderr": stderr},
            error=None if ok else stderr or f"non-zero exit: {returncode}",
        )
