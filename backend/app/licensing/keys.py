from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

# License keys are issued in groups of 5 chars x 5 segments, e.g.:
#   MAPB-7XKQM-3JT2N-VFC9R-PZ4HD
# - First group encodes the tier: MAPB = Basic, MAPP = Pro.
# - The other four groups are cryptographically random and form a 100-bit
#   secret. The plaintext key is shown to the user *once* at issue time;
#   we persist only the SHA-256 hash in licenses.key_hash. Validation is
#   constant-time via hmac.compare_digest.

Tier = Literal["basic", "pro"]

_TIER_PREFIX: dict[Tier, str] = {"basic": "MAPB", "pro": "MAPP"}
_PREFIX_TO_TIER: dict[str, Tier] = {v: k for k, v in _TIER_PREFIX.items()}
_SEGMENT_CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O/I/L/1 (read-easy)
_KEY_RE = re.compile(r"^(MAPB|MAPP)(?:-[A-Z0-9]{5}){4}$")


def generate_license_key(tier: Tier) -> str:
    """Return a freshly-randomised plaintext key. Caller MUST persist only the
    hash (via `hash_license_key`) — the plaintext is the buyer's only copy."""

    prefix = _TIER_PREFIX[tier]
    segments = [_random_segment() for _ in range(4)]
    return f"{prefix}-" + "-".join(segments)


def _random_segment() -> str:
    return "".join(secrets.choice(_SEGMENT_CHARSET) for _ in range(5))


def format_license_key(raw: str) -> str:
    """Normalise user-supplied input — uppercase, strip whitespace, accept
    lowercase / unhyphenated input ('mapb7xkqm3jt2nvfc9rpz4hd')."""

    cleaned = re.sub(r"\s+", "", raw.upper())
    if not cleaned:
        return cleaned
    # If the user pasted without hyphens, re-insert them.
    if "-" not in cleaned and len(cleaned) == 24:
        return cleaned[:4] + "-" + "-".join(
            cleaned[i : i + 5] for i in range(4, 24, 5)
        )
    return cleaned


def hash_license_key(plaintext: str) -> str:
    """SHA-256 hex digest. Deterministic — same plaintext always hashes the
    same way — so the DB unique index on key_hash catches re-issues."""

    return hashlib.sha256(format_license_key(plaintext).encode("utf-8")).hexdigest()


@dataclass(slots=True)
class LicenseValidation:
    """Result of `validate_license_key`. Always returned, even on failure —
    callers branch on `ok` rather than catching exceptions."""

    ok: bool
    tier: Tier | None = None
    reason: str = ""


def validate_license_key(
    plaintext: str,
    *,
    stored_hash: str | None,
    status: str,
    revoked_at: datetime | None = None,
) -> LicenseValidation:
    """Compare a plaintext key supplied by an installed product against the
    stored hash. Constant-time on the hash compare. Status / revocation
    checks happen even on hash mismatch so we never leak which side failed."""

    formatted = format_license_key(plaintext)
    if not _KEY_RE.match(formatted):
        return LicenseValidation(ok=False, reason="malformed key")

    if stored_hash is None:
        return LicenseValidation(ok=False, reason="unknown key")

    computed = hash_license_key(formatted)
    hash_ok = hmac.compare_digest(computed, stored_hash)
    status_ok = status == "active" and revoked_at is None

    if not hash_ok or not status_ok:
        # Single failure reason — never tell the client which check failed.
        return LicenseValidation(ok=False, reason="invalid or revoked")

    tier = _tier_from_key(formatted)
    return LicenseValidation(ok=True, tier=tier)


def _tier_from_key(formatted: str) -> Tier | None:
    prefix = formatted.split("-", 1)[0]
    return _PREFIX_TO_TIER.get(prefix)
