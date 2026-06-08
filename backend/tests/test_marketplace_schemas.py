from __future__ import annotations

import uuid

import pytest

from app.schemas.listing import ListingCreate, ListingUpdate
from app.schemas.order import OrderCreate


def _listing(**overrides: object) -> ListingCreate:
    base = {
        "seller_user_id": uuid.uuid4(),
        "type": "agent_template",
        "name": "Summariser pro",
        "slug": "summariser-pro",
        "description": "",
        "price_cents": 500,
    }
    base.update(overrides)
    return ListingCreate(**base)  # type: ignore[arg-type]


# -------- ListingCreate --------


def test_listing_create_minimum_valid_shape() -> None:
    listing = _listing()
    assert listing.currency == "usd"
    assert listing.template_data == {}


def test_listing_create_rejects_negative_price() -> None:
    with pytest.raises(ValueError):
        _listing(price_cents=-1)


def test_listing_create_rejects_invalid_slugs() -> None:
    for bad in ["Has-Capitals", "trailing-", "-leading", "double--hyphen", "spaces are bad", "a"]:
        with pytest.raises(ValueError):
            _listing(slug=bad)


def test_listing_create_accepts_clean_slugs() -> None:
    for ok in ["fetch", "summariser-pro", "ver2", "a1-b2-c3"]:
        listing = _listing(slug=ok)
        assert listing.slug == ok


def test_listing_create_rejects_wrong_currency_length() -> None:
    with pytest.raises(ValueError):
        _listing(currency="us")
    with pytest.raises(ValueError):
        _listing(currency="usdc")


# -------- ListingUpdate --------


def test_listing_update_all_fields_optional() -> None:
    upd = ListingUpdate()
    assert upd.name is None
    assert upd.price_cents is None
    assert upd.status is None


def test_listing_update_rejects_invalid_status() -> None:
    with pytest.raises(ValueError):
        ListingUpdate(status="weird-status")  # type: ignore[arg-type]


def test_listing_update_accepts_known_statuses() -> None:
    for s in ("draft", "pending", "approved", "rejected"):
        upd = ListingUpdate(status=s)
        assert upd.status == s


def test_listing_update_rejects_negative_price() -> None:
    with pytest.raises(ValueError):
        ListingUpdate(price_cents=-1)


# -------- OrderCreate --------


def test_order_create_marketplace_purchase_shape() -> None:
    o = OrderCreate(
        buyer_email="x@example.com",
        buyer_name="X Y",
        kind="marketplace_purchase",
        listing_id=uuid.uuid4(),
    )
    assert o.currency == "usd"
    assert o.listing_id is not None


def test_order_create_license_shape() -> None:
    o = OrderCreate(
        buyer_email="x@example.com",
        buyer_name="X Y",
        kind="license_basic",
    )
    assert o.listing_id is None


def test_order_create_rejects_unknown_kind() -> None:
    with pytest.raises(ValueError):
        OrderCreate(
            buyer_email="x@example.com",
            buyer_name="X",
            kind="bogus",  # type: ignore[arg-type]
        )


def test_order_create_requires_well_formed_email() -> None:
    with pytest.raises(ValueError):
        OrderCreate(buyer_email="not-an-email", buyer_name="X", kind="license_basic")


def test_order_create_requires_non_empty_name() -> None:
    with pytest.raises(ValueError):
        OrderCreate(buyer_email="x@example.com", buyer_name="", kind="license_basic")
