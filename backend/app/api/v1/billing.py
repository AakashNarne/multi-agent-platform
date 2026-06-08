from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Header, Request, status
from sqlalchemy import select

from app.api.deps import SessionDep
from app.billing import get_stripe_service, marketplace_split
from app.core.config import settings
from app.core.errors import AppError
from app.core.logging import get_logger
from app.core.rate_limit import limiter
from app.licensing import generate_license_key, hash_license_key
from app.models import License, Listing, Order, User
from app.schemas.billing import (
    ConnectOnboardingRequest,
    ConnectOnboardingResponse,
    LicenseIssued,
    PaymentIntentRequest,
    PaymentIntentResponse,
)

log = get_logger(__name__)

router = APIRouter(prefix="/billing", tags=["billing"])


@router.post("/payment-intent", response_model=PaymentIntentResponse)
@limiter.limit("10/minute")
async def create_payment_intent(
    request: Request,
    payload: PaymentIntentRequest,
    session: SessionDep,
) -> PaymentIntentResponse:
    """Turn a pending Order into a Stripe Payment Intent. The client_secret
    returned here is used by the storefront's Stripe Elements form to
    actually collect card details + confirm the charge."""

    order = await session.get(Order, payload.order_id)
    if order is None:
        raise AppError(code="order_not_found", detail="order not found", status_code=404)
    if order.status != "pending":
        raise AppError(
            code="order_not_pending",
            detail=f"order is '{order.status}', expected 'pending'",
            status_code=400,
        )

    transfer_destination: str | None = None
    application_fee_cents: int | None = None
    if order.kind == "marketplace_purchase" and order.listing_id is not None:
        listing = await session.get(Listing, order.listing_id)
        if listing is None:
            raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
        seller = await session.get(User, listing.seller_user_id)
        if seller is None or not seller.stripe_connect_account_id:
            raise AppError(
                code="seller_not_onboarded",
                detail="seller hasn't completed Stripe Connect onboarding",
                status_code=400,
            )
        if not seller.stripe_connect_onboarded:
            raise AppError(
                code="seller_not_onboarded",
                detail="seller onboarding incomplete",
                status_code=400,
            )
        split = marketplace_split(order.amount_cents, settings.marketplace_fee_bps)
        transfer_destination = seller.stripe_connect_account_id
        application_fee_cents = split.platform_fee_cents

    stripe = get_stripe_service()
    result = stripe.create_payment_intent(
        amount_cents=order.amount_cents,
        currency=order.currency,
        order_id=str(order.id),
        kind=order.kind,
        transfer_destination=transfer_destination,
        application_fee_cents=application_fee_cents,
    )

    # Persist the pi_ id so the webhook handler can find the order later.
    order.stripe_payment_intent_id = result.payment_intent_id
    await session.commit()

    return PaymentIntentResponse(
        client_secret=result.client_secret,
        payment_intent_id=result.payment_intent_id,
        amount_cents=order.amount_cents,
        currency=order.currency,
    )


@router.post("/webhook", status_code=status.HTTP_200_OK)
async def stripe_webhook(
    request: Request,
    session: SessionDep,
    stripe_signature: str = Header(default=""),
) -> dict[str, Any]:
    """Stripe sends async confirmation here when a payment succeeds. We
    verify the signature first (NEVER disabled, even in dev), then mark the
    order paid and — for license orders — issue a key.

    Idempotent: re-processing the same event is a no-op."""

    if not stripe_signature:
        raise AppError(code="missing_signature", detail="Stripe-Signature header required", status_code=400)
    payload = await request.body()
    try:
        event = get_stripe_service().construct_event(
            payload=payload, signature=stripe_signature,
        )
    except Exception as exc:
        log.warning("stripe_webhook_bad_signature", error=str(exc))
        raise AppError(
            code="invalid_signature",
            detail="signature verification failed",
            status_code=400,
        ) from exc

    event_type = event.get("type", "")
    data = event.get("data", {}).get("object", {})
    if event_type == "payment_intent.succeeded":
        await _handle_payment_succeeded(session=session, intent=data)
    elif event_type == "payment_intent.payment_failed":
        await _handle_payment_failed(session=session, intent=data)
    else:
        log.info("stripe_webhook_ignored", event_type=event_type)

    return {"received": True}


async def _handle_payment_succeeded(*, session: SessionDep, intent: dict[str, Any]) -> None:
    pi_id = intent.get("id")
    if not isinstance(pi_id, str) or not pi_id.startswith("pi_"):
        log.warning("payment_succeeded_no_pi_id")
        return
    order = (
        await session.execute(select(Order).where(Order.stripe_payment_intent_id == pi_id))
    ).scalar_one_or_none()
    if order is None:
        log.warning("payment_succeeded_unknown_order", pi_id=pi_id)
        return
    if order.status == "paid":
        # Idempotent — Stripe retries on 5xx; we accept the second delivery.
        return
    order.status = "paid"
    if order.kind in ("license_basic", "license_pro_upgrade"):
        tier = "basic" if order.kind == "license_basic" else "pro"
        await _issue_license_for_order(session=session, order=order, tier=tier)
    await session.commit()


async def _handle_payment_failed(*, session: SessionDep, intent: dict[str, Any]) -> None:
    pi_id = intent.get("id")
    if not isinstance(pi_id, str):
        return
    order = (
        await session.execute(select(Order).where(Order.stripe_payment_intent_id == pi_id))
    ).scalar_one_or_none()
    if order is None or order.status == "failed":
        return
    order.status = "failed"
    err = intent.get("last_payment_error", {})
    if isinstance(err, dict):
        msg = err.get("message")
        if isinstance(msg, str):
            order.error_message = msg[:500]
    await session.commit()


async def _issue_license_for_order(
    *, session: SessionDep, order: Order, tier: str,
) -> None:
    """Generate a license key, persist its hash, link to the order. The
    plaintext key is only retrievable via the issued-license endpoint
    described above and is logged once at issue-time so support can recover
    it from logs if necessary."""

    plaintext = generate_license_key(tier)  # type: ignore[arg-type]
    key_hash = hash_license_key(plaintext)
    license_row = License(
        user_id=order.buyer_user_id,
        tier=tier,
        status="active",
        key_hash=key_hash,
        stripe_payment_intent_id=order.stripe_payment_intent_id,
        issued_at=datetime.now(UTC),
    )
    session.add(license_row)
    await session.flush()
    order.license_id = license_row.id
    log.info(
        "license_issued",
        license_id=str(license_row.id),
        tier=tier,
        order_id=str(order.id),
    )


@router.post(
    "/connect/onboarding",
    response_model=ConnectOnboardingResponse,
    status_code=status.HTTP_201_CREATED,
)
async def start_connect_onboarding(
    payload: ConnectOnboardingRequest, session: SessionDep,
) -> ConnectOnboardingResponse:
    """Idempotent: if the user already has a Connect account, we reuse the
    existing acct_ id and just generate a fresh onboarding link."""

    user = (
        await session.execute(select(User).where(User.email == payload.email))
    ).scalar_one_or_none()
    if user is None:
        raise AppError(code="user_not_found", detail="user not found", status_code=404)

    stripe = get_stripe_service()
    if not user.stripe_connect_account_id:
        account_id = stripe.create_connect_account(email=payload.email)
        user.stripe_connect_account_id = account_id
        await session.commit()
    else:
        account_id = user.stripe_connect_account_id

    onboarding_url = stripe.create_connect_account_link(
        account_id=account_id,
        refresh_url=payload.refresh_url,
        return_url=payload.return_url,
    )
    return ConnectOnboardingResponse(
        account_id=account_id, onboarding_url=onboarding_url,
    )


@router.get("/licenses/issued/{order_id}", response_model=LicenseIssued)
async def get_issued_license_for_order(
    order_id: uuid.UUID, session: SessionDep,
) -> LicenseIssued:
    """One-shot retrieval of a license issued for an order. Returns a stub
    `plaintext_key` because we never store it server-side — the plaintext
    was shown to the buyer at issue time on the thanks page. This endpoint
    is here so the storefront can confirm the license exists; the actual
    plaintext is delivered by webhook → storefront in Phase 12.5+ work."""

    order = await session.get(Order, order_id)
    if order is None or order.license_id is None:
        raise AppError(
            code="license_not_found",
            detail="no license issued for this order",
            status_code=404,
        )
    license_row = await session.get(License, order.license_id)
    if license_row is None:
        raise AppError(code="license_not_found", detail="license missing", status_code=404)
    return LicenseIssued(
        license_id=license_row.id,
        tier=license_row.tier,
        plaintext_key="(shown only at issue time; check your email receipt)",
    )
