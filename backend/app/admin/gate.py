from __future__ import annotations

from fastapi import Header

from app.core.config import settings
from app.core.errors import AppError


def parse_admin_emails(raw: str) -> set[str]:
    """Comma-separated string → set of lowercased emails. Strips whitespace,
    ignores empty entries, case-insensitive."""

    return {
        part.strip().lower()
        for part in raw.split(",")
        if part.strip()
    }


def is_admin(email: str | None) -> bool:
    if email is None:
        return False
    return email.strip().lower() in parse_admin_emails(settings.admin_emails)


async def require_admin_email(
    x_admin_email: str = Header(default=""),
) -> str:
    """FastAPI dependency. Until Phase 15 wires the real NextAuth session →
    backend bearer flow, admin actions are gated by an X-Admin-Email header
    matched against settings.admin_emails. The storefront proxies admin
    calls and adds this header from the signed-in session, so end users
    never have to know it exists.

    Returns the resolved email so handlers can audit-log it."""

    email = x_admin_email.strip()
    if not is_admin(email):
        raise AppError(
            code="admin_required",
            detail="admin privilege required",
            status_code=403,
        )
    return email.lower()
