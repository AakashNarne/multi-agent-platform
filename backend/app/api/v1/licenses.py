from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Request
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.errors import AppError
from app.core.logging import get_logger
from app.core.rate_limit import limiter
from app.licensing import hash_license_key, validate_license_key
from app.models import License
from app.schemas.license import (
    LicenseRead,
    LicenseValidateRequest,
    LicenseValidateResponse,
)

log = get_logger(__name__)

router = APIRouter(prefix="/licenses", tags=["licenses"])


@router.post("/validate", response_model=LicenseValidateResponse)
@limiter.limit("10/minute")
async def validate_license(
    request: Request,
    payload: LicenseValidateRequest,
    session: SessionDep,
) -> LicenseValidateResponse:
    """The endpoint installed copies of the platform call home to on first
    boot and periodically (every 24h). NEVER logs the plaintext key — only
    the hash is persisted and the success/failure result is logged.

    Returns a small, constant-shape response on both success and failure so
    timing / response-size oracles can't be used to enumerate keys."""

    key_hash = hash_license_key(payload.license_key)
    # NOTE: payload.license_key is intentionally NOT logged. Never INFO-log
    # full prompts or secrets per CLAUDE.md.

    row = (
        await session.execute(select(License).where(License.key_hash == key_hash))
    ).scalar_one_or_none()
    if row is None:
        log.info("license_validate_unknown")
        return LicenseValidateResponse(ok=False, reason="invalid or revoked")

    result = validate_license_key(
        payload.license_key,
        stored_hash=row.key_hash,
        status=row.status,
        revoked_at=row.revoked_at,
    )

    if result.ok:
        # First-bind a machine fingerprint if provided and unset; otherwise
        # don't overwrite (machine reinstalls keep the same key).
        if payload.machine_fingerprint and not row.machine_fingerprint:
            row.machine_fingerprint = payload.machine_fingerprint
        row.last_validated_at = datetime.now(UTC)
        await session.commit()
        log.info("license_validate_ok", license_id=str(row.id), tier=result.tier)
        return LicenseValidateResponse(ok=True, tier=result.tier)

    log.info("license_validate_failed", license_id=str(row.id), reason=result.reason)
    return LicenseValidateResponse(ok=False, reason=result.reason)


@router.get("/{license_id}", response_model=LicenseRead)
async def get_license(license_id: uuid.UUID, session: SessionDep) -> LicenseRead:
    row = await session.get(License, license_id)
    if row is None:
        raise AppError(code="license_not_found", detail="license not found", status_code=404)
    return LicenseRead.model_validate(row)


@router.post("/{license_id}/revoke", response_model=LicenseRead)
async def revoke_license(license_id: uuid.UUID, session: SessionDep) -> LicenseRead:
    row = await session.get(License, license_id)
    if row is None:
        raise AppError(code="license_not_found", detail="license not found", status_code=404)
    if row.status == "revoked":
        return LicenseRead.model_validate(row)
    row.status = "revoked"
    row.revoked_at = datetime.now(UTC)
    await session.commit()
    log.info("license_revoked", license_id=str(license_id))
    return LicenseRead.model_validate(row)
