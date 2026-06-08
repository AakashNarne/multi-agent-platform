from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path
from typing import Any

from app.core.config import settings

# Audit-hook prelude injected at the top of every python_exec snippet.
# sys.addaudithook is CPython 3.8+ and is irremovable once registered —
# no user-space code can bypass it. Gaps: C extensions and ctypes can
# still call open(2) directly; true isolation requires firejail / gVisor
# in production.
_AUDIT_PRELUDE = """\
import sys as _sys

_workspace = {workspace!r}
_sensitive_reads = ("/etc/passwd", "/etc/shadow", "/root/", "/proc/sys/")


def _sandbox_audit(event: str, args: tuple) -> None:  # type: ignore[type-arg]
    if event != "open":
        return
    fname = args[0] if args else None
    if not fname or not isinstance(fname, str) or not fname.startswith("/"):
        return
    mode = args[1] if len(args) > 1 else None
    is_write = isinstance(mode, str) and any(c in mode for c in "wax+")
    if is_write and not fname.startswith(_workspace):
        raise PermissionError("sandbox: write outside workspace denied: " + fname)
    if any(fname.startswith(p) for p in _sensitive_reads):
        raise PermissionError("sandbox: read denied: " + fname)


_sys.addaudithook(_sandbox_audit)
del _sys, _workspace, _sensitive_reads, _sandbox_audit
"""


class SandboxViolation(ValueError):
    """Raised when a tool attempts to access paths outside the workspace jail."""


def resolve_path(raw: str, agent_id: str | None = None) -> Path:
    """Resolve *raw* to an absolute path inside the workspace jail.

    Rejects:
    - absolute paths
    - components that escape via '..'
    - symlinks whose resolved target is outside the jail
    """
    if not raw or Path(raw).is_absolute():
        raise SandboxViolation("absolute paths are not allowed")

    root = settings.workspace_path
    if agent_id:
        root = root / f"agent_{agent_id}"
        root.mkdir(parents=True, exist_ok=True)

    root_resolved = root.resolve()
    candidate = (root / raw).resolve()

    if not _within(candidate, root_resolved):
        raise SandboxViolation("path escapes the workspace")

    # Walk each component — any symlink that resolves outside the jail is
    # rejected even if the final candidate looks safe.
    try:
        parts = candidate.relative_to(root_resolved).parts
    except ValueError as exc:
        raise SandboxViolation("path escapes the workspace") from exc

    check = root_resolved
    for part in parts:
        check = check / part
        if check.exists() and check.is_symlink():
            real = check.resolve()
            if not _within(real, root_resolved):
                raise SandboxViolation("symlink escapes the workspace")

    return candidate


def _within(path: Path, root: Path) -> bool:
    try:
        path.relative_to(root)
        return True
    except ValueError:
        return False


async def run_python_subprocess(
    code: str,
    *,
    timeout_seconds: int,
    mem_mb: int,
    cwd: Path,
) -> tuple[bool, str, str, int]:
    """Execute *code* in an isolated Python subprocess.

    Returns (ok, stdout, stderr, returncode).

    Isolation layers:
    - sys.addaudithook blocks writes outside *cwd* and reads of /etc/passwd etc.
    - RLIMIT_AS memory cap on Linux (suppressed elsewhere)
    - RLIMIT_CORE = 0 (no core dumps)
    - Minimal environment: PATH + LANG only
    - cwd = workspace directory
    - -I flag: isolated mode (no PYTHONPATH / user site-packages)
    """
    prelude = _AUDIT_PRELUDE.format(workspace=str(cwd))
    full_code = prelude + "\n" + code

    env: dict[str, str] = {
        "PATH": os.environ.get("PATH", ""),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
    }

    preexec_fn: Any = _make_preexec(mem_mb) if sys.platform != "win32" else None

    try:
        proc = await asyncio.create_subprocess_exec(
            sys.executable,
            "-I",
            "-c",
            full_code,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            env=env,
            cwd=str(cwd),
            preexec_fn=preexec_fn,
        )
    except OSError as exc:
        return False, "", f"spawn failed: {exc}", -1

    try:
        stdout_b, stderr_b = await asyncio.wait_for(
            proc.communicate(), timeout=float(timeout_seconds)
        )
    except TimeoutError:
        proc.kill()
        await proc.wait()
        return False, "", f"timeout after {timeout_seconds}s", -1

    stdout = stdout_b.decode("utf-8", errors="replace")
    stderr = stderr_b.decode("utf-8", errors="replace")
    rc = proc.returncode if proc.returncode is not None else -1
    return rc == 0, stdout, stderr, rc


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
