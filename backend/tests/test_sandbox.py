from __future__ import annotations

from pathlib import Path

import pytest

from app.core.sandbox import SandboxViolation, resolve_path, run_python_subprocess

# ---------------------------------------------------------------------------
# resolve_path
# ---------------------------------------------------------------------------


def test_resolve_normal_path(tmp_path: Path) -> None:
    (tmp_path / "sub").mkdir()
    import app.core.config as cfg_module
    orig = cfg_module.settings.workspace_dir
    cfg_module.settings.__dict__["workspace_dir"] = str(tmp_path)
    try:
        result = resolve_path("sub/file.txt")
        assert str(result).startswith(str(tmp_path))
    finally:
        cfg_module.settings.__dict__["workspace_dir"] = orig


def test_resolve_path_rejects_absolute() -> None:
    with pytest.raises(SandboxViolation, match="absolute"):
        resolve_path("/etc/passwd")


def test_resolve_path_rejects_traversal(tmp_path: Path) -> None:
    import app.core.config as cfg_module
    orig = cfg_module.settings.workspace_dir
    cfg_module.settings.__dict__["workspace_dir"] = str(tmp_path)
    try:
        with pytest.raises(SandboxViolation, match="escapes"):
            resolve_path("../../etc/passwd")
    finally:
        cfg_module.settings.__dict__["workspace_dir"] = orig


def test_resolve_path_rejects_escaping_symlink(tmp_path: Path) -> None:
    import app.core.config as cfg_module
    orig = cfg_module.settings.workspace_dir
    cfg_module.settings.__dict__["workspace_dir"] = str(tmp_path)
    (tmp_path / "link").symlink_to("/etc")
    try:
        with pytest.raises(SandboxViolation, match=r"symlink|escapes"):
            resolve_path("link/passwd")
    finally:
        cfg_module.settings.__dict__["workspace_dir"] = orig


# ---------------------------------------------------------------------------
# run_python_subprocess
# ---------------------------------------------------------------------------


async def test_subprocess_runs_simple_code(tmp_path: Path) -> None:
    ok, stdout, _stderr, rc = await run_python_subprocess(
        "print('hello')",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert ok
    assert "hello" in stdout
    assert rc == 0


async def test_subprocess_captures_stderr(tmp_path: Path) -> None:
    _ok, _stdout, stderr, _rc = await run_python_subprocess(
        "import sys; sys.stderr.write('err')",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert "err" in stderr


async def test_subprocess_timeout(tmp_path: Path) -> None:
    _ok, _stdout, stderr, _rc = await run_python_subprocess(
        "import time; time.sleep(60)",
        timeout_seconds=1,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert "timeout" in stderr


async def test_subprocess_nonzero_exit(tmp_path: Path) -> None:
    ok, _stdout, _stderr, rc = await run_python_subprocess(
        "raise SystemExit(1)",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert not ok
    assert rc != 0


async def test_subprocess_blocks_passwd_read(tmp_path: Path) -> None:
    ok, _stdout, stderr, rc = await run_python_subprocess(
        "open('/etc/passwd').read()",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert not ok
    assert "sandbox" in stderr.lower() or rc != 0


async def test_subprocess_blocks_write_outside_workspace(tmp_path: Path) -> None:
    ok, _stdout, stderr, rc = await run_python_subprocess(
        "open('/tmp/escape.txt', 'w').write('x')",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert not ok
    assert "sandbox" in stderr.lower() or rc != 0


async def test_subprocess_allows_write_inside_workspace(tmp_path: Path) -> None:
    ok, _stdout, _stderr, _rc = await run_python_subprocess(
        "open('out.txt', 'w').write('ok')",
        timeout_seconds=5,
        mem_mb=64,
        cwd=tmp_path,
    )
    assert ok
    assert (tmp_path / "out.txt").read_text() == "ok"
