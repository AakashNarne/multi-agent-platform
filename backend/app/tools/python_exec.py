from __future__ import annotations

import asyncio
import os
import sys
from typing import Any, ClassVar

from app.core.config import settings
from app.tools.base import ToolBase, ToolResult

# Best-effort sandbox: subprocess, wall-clock timeout, RLIMIT_AS memory cap on
# Unix. NOT a true sandbox — do not expose to untrusted users without an outer
# layer (firejail, nsjail, gVisor, or container-per-call). Phase 15 will harden.


class PythonExecTool(ToolBase):
    name: ClassVar[str] = "python_exec"
    description: ClassVar[str] = (
        "Execute a short Python snippet in an isolated subprocess. "
        "Captures stdout and stderr. Time- and memory-limited. "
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

        preexec_fn = _make_preexec(mem_mb) if sys.platform != "win32" else None

        try:
            proc = await asyncio.create_subprocess_exec(
                sys.executable,
                "-I",
                "-c",
                code,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env={"PATH": os.environ.get("PATH", "")},
                preexec_fn=preexec_fn,
            )
        except OSError as exc:
            return ToolResult(ok=False, output="", error=f"spawn failed: {exc}")

        try:
            stdout_b, stderr_b = await asyncio.wait_for(
                proc.communicate(), timeout=timeout
            )
        except (TimeoutError, asyncio.TimeoutError):  # noqa: UP041
            proc.kill()
            await proc.wait()
            return ToolResult(
                ok=False,
                output="",
                error=f"timeout after {timeout}s",
            )

        stdout = stdout_b.decode("utf-8", errors="replace")
        stderr = stderr_b.decode("utf-8", errors="replace")
        ok = proc.returncode == 0
        return ToolResult(
            ok=ok,
            output=stdout,
            metadata={"returncode": proc.returncode, "stderr": stderr},
            error=None if ok else f"non-zero exit: {proc.returncode}",
        )


def _make_preexec(mem_mb: int) -> Any:
    def _set_limits() -> None:
        import contextlib
        import resource

        mem_bytes = mem_mb * 1024 * 1024
        with contextlib.suppress(ValueError, OSError):
            resource.setrlimit(resource.RLIMIT_AS, (mem_bytes, mem_bytes))
        with contextlib.suppress(ValueError, OSError):
            resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

    return _set_limits
