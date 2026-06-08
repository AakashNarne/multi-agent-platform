from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select

from app.admin import require_admin_email
from app.api.deps import SessionDep
from app.billing import get_stripe_service
from app.core.errors import AppError
from app.core.logging import get_logger
from app.core.rate_limit import limiter
from app.models import License, Listing, Order, User
from app.schemas.admin import (
    AdminListingRead,
    AdminOrderRead,
    AdminStats,
    AdminUserRead,
    AdminUserRoleUpdate,
    ListingModerationAction,
    RefundRequest,
)

log = get_logger(__name__)

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin_email)],
)


@router.get("/stats", response_model=AdminStats)
@limiter.limit("30/minute")
async def admin_stats(request: Request, session: SessionDep) -> AdminStats:
    total_users = (await session.execute(select(func.count(User.id)))).scalar_one()

    order_rows = (
        await session.execute(
            select(Order.status, func.count(Order.id)).group_by(Order.status),
        )
    ).all()
    order_counts: dict[str, int] = {s: int(n) for s, n in order_rows}

    total_revenue = (
        await session.execute(
            select(func.coalesce(func.sum(Order.amount_cents), 0)).where(
                Order.status == "paid",
            ),
        )
    ).scalar_one()

    active_licenses = (
        await session.execute(
            select(func.count(License.id)).where(License.status == "active"),
        )
    ).scalar_one()

    listings_rows = (
        await session.execute(
            select(Listing.status, func.count(Listing.id)).group_by(Listing.status),
        )
    ).all()
    listings_by_status: dict[str, int] = {s: int(n) for s, n in listings_rows}

    return AdminStats(
        total_users=int(total_users),
        total_orders=sum(order_counts.values()),
        paid_orders=order_counts.get("paid", 0),
        refunded_orders=order_counts.get("refunded", 0),
        failed_orders=order_counts.get("failed", 0),
        pending_orders=order_counts.get("pending", 0),
        total_revenue_cents=int(total_revenue),
        active_licenses=int(active_licenses),
        listings_pending=listings_by_status.get("pending", 0)
        + listings_by_status.get("draft", 0),
        listings_approved=listings_by_status.get("approved", 0),
        listings_rejected=listings_by_status.get("rejected", 0),
    )


# -------- Listings moderation --------


@router.get("/listings", response_model=list[AdminListingRead])
@limiter.limit("30/minute")
async def admin_list_listings(
    request: Request,
    session: SessionDep,
    status_filter: Literal["draft", "pending", "approved", "rejected"]
    | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[AdminListingRead]:
    stmt = select(Listing).order_by(Listing.created_at.desc()).limit(limit)
    if status_filter is not None:
        stmt = stmt.where(Listing.status == status_filter)
    rows = (await session.execute(stmt)).scalars()
    return [AdminListingRead.model_validate(li) for li in rows]


@router.post("/listings/{listing_id}/approve", response_model=AdminListingRead)
@limiter.limit("30/minute")
async def admin_approve_listing(
    request: Request,
    listing_id: uuid.UUID,
    payload: ListingModerationAction,
    session: SessionDep,
    admin_email: str = Depends(require_admin_email),
) -> AdminListingRead:
    listing = await session.get(Listing, listing_id)
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    listing.status = "approved"
    await session.commit()
    await session.refresh(listing)
    log.info(
        "admin_listing_approved",
        listing_id=str(listing_id),
        admin=admin_email,
        note=payload.note,
    )
    return AdminListingRead.model_validate(listing)


@router.post("/listings/{listing_id}/reject", response_model=AdminListingRead)
@limiter.limit("30/minute")
async def admin_reject_listing(
    request: Request,
    listing_id: uuid.UUID,
    payload: ListingModerationAction,
    session: SessionDep,
    admin_email: str = Depends(require_admin_email),
) -> AdminListingRead:
    listing = await session.get(Listing, listing_id)
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    listing.status = "rejected"
    await session.commit()
    await session.refresh(listing)
    log.info(
        "admin_listing_rejected",
        listing_id=str(listing_id),
        admin=admin_email,
        note=payload.note,
    )
    return AdminListingRead.model_validate(listing)


# -------- Orders + refunds --------


@router.get("/orders", response_model=list[AdminOrderRead])
@limiter.limit("30/minute")
async def admin_list_orders(
    request: Request,
    session: SessionDep,
    status_filter: Literal["pending", "paid", "refunded", "failed"]
    | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[AdminOrderRead]:
    stmt = select(Order).order_by(Order.created_at.desc()).limit(limit)
    if status_filter is not None:
        stmt = stmt.where(Order.status == status_filter)
    rows = (await session.execute(stmt)).scalars()
    return [AdminOrderRead.model_validate(o) for o in rows]


@router.post("/orders/{order_id}/refund", response_model=AdminOrderRead)
@limiter.limit("30/minute")
async def admin_refund_order(
    request: Request,
    order_id: uuid.UUID,
    payload: RefundRequest,
    session: SessionDep,
    admin_email: str = Depends(require_admin_email),
) -> AdminOrderRead:
    """Refund a paid order. If `stripe_refund=True` and a Payment Intent
    exists, calls Stripe's Refunds API; otherwise just flips status.
    Revokes any linked license atomically."""

    order = await session.get(Order, order_id)
    if order is None:
        raise AppError(code="order_not_found", detail="order not found", status_code=404)
    if order.status == "refunded":
        return AdminOrderRead.model_validate(order)
    if order.status not in ("paid", "pending"):
        raise AppError(
            code="order_not_refundable",
            detail=f"order is '{order.status}', cannot refund",
            status_code=400,
        )

    if payload.stripe_refund and order.stripe_payment_intent_id:
        try:
            stripe = get_stripe_service()
            client = stripe._client()
            client.Refund.create(
                payment_intent=order.stripe_payment_intent_id,
                reason="requested_by_customer",
            )
        except Exception as exc:
            log.exception(
                "admin_refund_stripe_failed",
                order_id=str(order_id),
                admin=admin_email,
                error=str(exc),
            )
            raise AppError(
                code="stripe_refund_failed",
                detail=f"Stripe refund failed: {exc}",
                status_code=502,
            ) from exc

    order.status = "refunded"
    if payload.reason:
        order.error_message = payload.reason[:500]
    if order.license_id is not None:
        lic = await session.get(License, order.license_id)
        if lic is not None and lic.status != "revoked":
            lic.status = "revoked"
            lic.revoked_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(order)
    log.info(
        "admin_order_refunded",
        order_id=str(order_id),
        admin=admin_email,
        stripe=payload.stripe_refund,
    )
    return AdminOrderRead.model_validate(order)


# -------- Users + role management --------


@router.get("/users", response_model=list[AdminUserRead])
@limiter.limit("30/minute")
async def admin_list_users(
    request: Request,
    session: SessionDep,
    limit: int = Query(default=100, ge=1, le=500),
) -> list[AdminUserRead]:
    rows = (
        await session.execute(
            select(User).order_by(User.created_at.desc()).limit(limit),
        )
    ).scalars()
    return [AdminUserRead.model_validate(u) for u in rows]


@router.patch("/users/{user_id}/role", response_model=AdminUserRead)
@limiter.limit("30/minute")
async def admin_set_user_role(
    request: Request,
    user_id: uuid.UUID,
    payload: AdminUserRoleUpdate,
    session: SessionDep,
    admin_email: str = Depends(require_admin_email),
) -> AdminUserRead:
    user = await session.get(User, user_id)
    if user is None:
        raise AppError(code="user_not_found", detail="user not found", status_code=404)
    user.role = payload.role
    await session.commit()
    await session.refresh(user)
    log.info(
        "admin_user_role_changed",
        user_id=str(user_id),
        new_role=payload.role,
        admin=admin_email,
    )
    return AdminUserRead.model_validate(user)
