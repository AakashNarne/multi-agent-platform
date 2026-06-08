from __future__ import annotations

from dataclasses import dataclass


@dataclass(slots=True, frozen=True)
class SplitResult:
    """Decomposition of a marketplace sale into creator payout and platform fee.

    All amounts in cents. `creator_cents + platform_fee_cents == amount_cents`
    by construction — fee is computed first (always rounded down to favour
    the creator on the half-cent), creator gets the remainder."""

    amount_cents: int
    platform_fee_cents: int
    creator_cents: int


def marketplace_split(amount_cents: int, fee_bps: int) -> SplitResult:
    """Split an amount by basis-point fee. 1700 bps = 17%.

    Pure-Python, exact integer arithmetic — no floats anywhere on the money
    path. Negative amounts and out-of-range fees raise ValueError immediately
    so a misconfigured `MARKETPLACE_FEE_BPS` blows up at boot, not in a
    webhook handler where it'd silently undercut creators."""

    if amount_cents < 0:
        raise ValueError(f"amount_cents must be non-negative, got {amount_cents}")
    if fee_bps < 0 or fee_bps > 10_000:
        raise ValueError(f"fee_bps must be in [0, 10000], got {fee_bps}")
    # Integer floor-divide: platform fee rounds DOWN (favours the creator on
    # the half-cent). Creator picks up the remainder.
    platform_fee_cents = (amount_cents * fee_bps) // 10_000
    creator_cents = amount_cents - platform_fee_cents
    return SplitResult(
        amount_cents=amount_cents,
        platform_fee_cents=platform_fee_cents,
        creator_cents=creator_cents,
    )
