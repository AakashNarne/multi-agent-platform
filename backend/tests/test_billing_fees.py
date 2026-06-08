from __future__ import annotations

import pytest

from app.billing.fees import marketplace_split


def test_split_classic_17_percent() -> None:
    s = marketplace_split(amount_cents=10_000, fee_bps=1700)
    assert s.platform_fee_cents == 1700
    assert s.creator_cents == 8300
    assert s.amount_cents == s.platform_fee_cents + s.creator_cents


def test_split_zero_amount() -> None:
    s = marketplace_split(amount_cents=0, fee_bps=1700)
    assert s.platform_fee_cents == 0
    assert s.creator_cents == 0


def test_split_zero_fee_gives_creator_everything() -> None:
    s = marketplace_split(amount_cents=999, fee_bps=0)
    assert s.platform_fee_cents == 0
    assert s.creator_cents == 999


def test_split_full_fee_gives_platform_everything() -> None:
    s = marketplace_split(amount_cents=999, fee_bps=10_000)
    assert s.platform_fee_cents == 999
    assert s.creator_cents == 0


def test_split_rounds_fee_down_favouring_creator() -> None:
    # 1¢ at 50% → fee would be 0.5¢. Floor-divide → 0; creator gets the full cent.
    s = marketplace_split(amount_cents=1, fee_bps=5000)
    assert s.platform_fee_cents == 0
    assert s.creator_cents == 1


def test_split_decomposition_always_sums_back() -> None:
    for amt in (1, 100, 999, 1234, 99999):
        for bps in (0, 100, 1700, 9999, 10_000):
            s = marketplace_split(amount_cents=amt, fee_bps=bps)
            assert s.platform_fee_cents + s.creator_cents == amt


def test_split_rejects_negative_amount() -> None:
    with pytest.raises(ValueError):
        marketplace_split(amount_cents=-1, fee_bps=1700)


def test_split_rejects_out_of_range_fee_bps() -> None:
    with pytest.raises(ValueError):
        marketplace_split(amount_cents=100, fee_bps=-1)
    with pytest.raises(ValueError):
        marketplace_split(amount_cents=100, fee_bps=10_001)


def test_split_exact_at_basis_point() -> None:
    # 1 bps = 0.01%. At amount 10_000 → exactly 1¢ to platform.
    s = marketplace_split(amount_cents=10_000, fee_bps=1)
    assert s.platform_fee_cents == 1
    assert s.creator_cents == 9999
