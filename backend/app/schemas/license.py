from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LicenseValidateRequest(BaseModel):
    """What an installed product POSTs to /licenses/validate. The plaintext
    key is never logged at INFO; the handler hashes it immediately and only
    persists hashes."""

    license_key: str = Field(min_length=20, max_length=64)
    machine_fingerprint: str | None = Field(default=None, max_length=200)


class LicenseValidateResponse(BaseModel):
    ok: bool
    tier: str | None = None
    reason: str = ""
    expires_at: datetime | None = None


class LicenseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    tier: str
    status: str
    machine_fingerprint: str | None
    issued_at: datetime
    revoked_at: datetime | None
    tier_changed_at: datetime | None
    last_validated_at: datetime | None
    created_at: datetime
    updated_at: datetime
