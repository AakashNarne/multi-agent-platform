from __future__ import annotations

import pytest

from app.schemas.admin import (
    AdminUserRoleUpdate,
    ListingModerationAction,
    RefundRequest,
)


def test_refund_request_defaults() -> None:
    r = RefundRequest()
    assert r.reason == ""
    assert r.stripe_refund is True


def test_refund_request_accepts_reason() -> None:
    r = RefundRequest(reason="duplicate charge", stripe_refund=False)
    assert r.reason == "duplicate charge"
    assert r.stripe_refund is False


def test_refund_request_rejects_long_reason() -> None:
    with pytest.raises(ValueError):
        RefundRequest(reason="x" * 501)


def test_listing_moderation_action_default_note() -> None:
    a = ListingModerationAction()
    assert a.note == ""


def test_user_role_update_accepts_valid_roles() -> None:
    for role in ("user", "admin"):
        u = AdminUserRoleUpdate(role=role)
        assert u.role == role


def test_user_role_update_rejects_unknown_role() -> None:
    with pytest.raises(ValueError):
        AdminUserRoleUpdate(role="superuser")  # type: ignore[arg-type]
