from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.licensing.keys import (
    format_license_key,
    generate_license_key,
    hash_license_key,
    validate_license_key,
)


def test_generate_basic_key_has_correct_prefix() -> None:
    key = generate_license_key("basic")
    assert key.startswith("MAPB-")


def test_generate_pro_key_has_correct_prefix() -> None:
    key = generate_license_key("pro")
    assert key.startswith("MAPP-")


def test_generate_key_shape_is_5x5_segments() -> None:
    key = generate_license_key("basic")
    parts = key.split("-")
    assert len(parts) == 5
    assert len(parts[0]) == 4  # prefix MAPB / MAPP
    for seg in parts[1:]:
        assert len(seg) == 5


def test_generate_keys_are_unique_in_practice() -> None:
    # Birthday collision over 100 bits → vanishing chance in 1k samples.
    keys = {generate_license_key("basic") for _ in range(1000)}
    assert len(keys) == 1000


def test_generate_avoids_lookalike_characters() -> None:
    banned = set("01OILoili")
    for _ in range(50):
        key = generate_license_key("basic")
        body = key.replace("-", "")[4:]  # skip prefix
        assert banned.isdisjoint(set(body)), f"{key} contains a banned character"


def test_format_uppercases_and_strips_whitespace() -> None:
    assert format_license_key(" mapb-7xkqm-3jt2n-vfc9r-pz4hd ") == "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"


def test_format_inserts_hyphens_when_omitted() -> None:
    assert (
        format_license_key("MAPB7XKQM3JT2NVFC9RPZ4HD")
        == "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    )


def test_hash_is_deterministic() -> None:
    key = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    assert hash_license_key(key) == hash_license_key(key)


def test_hash_normalises_input() -> None:
    raw = "mapb 7xkqm 3jt2n vfc9r pz4hd"
    normalised = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    assert hash_license_key(raw) == hash_license_key(normalised)


def test_validate_rejects_malformed_key() -> None:
    result = validate_license_key(
        "not-a-key",
        stored_hash=hash_license_key("MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"),
        status="active",
    )
    assert result.ok is False
    assert "malformed" in result.reason


def test_validate_rejects_unknown_key_with_no_stored_hash() -> None:
    result = validate_license_key(
        "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD",
        stored_hash=None,
        status="active",
    )
    assert result.ok is False


def test_validate_accepts_matching_active_key() -> None:
    key = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    result = validate_license_key(
        key,
        stored_hash=hash_license_key(key),
        status="active",
    )
    assert result.ok is True
    assert result.tier == "basic"


def test_validate_distinguishes_pro_tier() -> None:
    key = "MAPP-3ABCD-4EFGH-5JKLM-6NPQR"
    result = validate_license_key(
        key,
        stored_hash=hash_license_key(key),
        status="active",
    )
    assert result.ok is True
    assert result.tier == "pro"


def test_validate_rejects_revoked_key() -> None:
    key = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    result = validate_license_key(
        key,
        stored_hash=hash_license_key(key),
        status="revoked",
        revoked_at=datetime.now(UTC),
    )
    assert result.ok is False


def test_validate_rejects_active_status_with_revocation_timestamp() -> None:
    # Defence in depth — even if status got out of sync, presence of
    # revoked_at MUST fail validation.
    key = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    result = validate_license_key(
        key,
        stored_hash=hash_license_key(key),
        status="active",
        revoked_at=datetime.now(UTC) - timedelta(days=30),
    )
    assert result.ok is False


def test_validate_rejects_mismatched_hash() -> None:
    submitted = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    other = "MAPB-3ABCD-4EFGH-5JKLM-6NPQR"
    result = validate_license_key(
        submitted,
        stored_hash=hash_license_key(other),
        status="active",
    )
    assert result.ok is False


def test_validate_failure_reasons_are_generic() -> None:
    # We must not leak which check failed — same reason for "wrong key" vs
    # "right key but revoked" vs "right key but status=other".
    key = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    other = "MAPB-3ABCD-4EFGH-5JKLM-6NPQR"
    wrong_hash = validate_license_key(
        key, stored_hash=hash_license_key(other), status="active",
    )
    revoked = validate_license_key(
        key,
        stored_hash=hash_license_key(key),
        status="revoked",
        revoked_at=datetime.now(UTC),
    )
    assert wrong_hash.reason == revoked.reason


@pytest.mark.parametrize(
    "bad",
    [
        "MAPB-",
        "MAPB-7XKQM",
        "XXXX-7XKQM-3JT2N-VFC9R-PZ4HD",  # wrong prefix
    ],
)
def test_validate_rejects_structurally_invalid_keys(bad: str) -> None:
    result = validate_license_key(
        bad, stored_hash=hash_license_key(bad), status="active",
    )
    # All samples should fail — either malformed or unknown tier.
    assert result.ok is False


def test_validate_accepts_lowercase_input_after_normalisation() -> None:
    # The formatter uppercases input before hashing/matching, so lowercase
    # is a valid form of the same key.
    canonical = "MAPB-7XKQM-3JT2N-VFC9R-PZ4HD"
    stored = hash_license_key(canonical)
    result = validate_license_key(
        canonical.lower(), stored_hash=stored, status="active",
    )
    assert result.ok is True
