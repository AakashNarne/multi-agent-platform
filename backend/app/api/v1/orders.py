from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.config import settings
from app.core.errors import AppError
from app.models import Listing, Order, User
from app.schemas.order import OrderCreate, OrderRead

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
async def create_order(payload: OrderCreate, session: SessionDep) -> OrderRead:
    """Phase 11: create the order row in `pending` state and stop.

    Phase 12 wires this to a Stripe Payment Intent — that handler will read
    the pending order, charge the buyer, and on webhook success flip the
    status to `paid` and issue a license / record a marketplace sale.

    Buyer identification is done by email here. If a `users` row exists with
    the same email we reuse it; otherwise we lazily create one (Phase 12
    swaps in the proper NextAuth → backend session check)."""

    # Lazily get-or-create the user row keyed by email.
    user = (
        await session.execute(select(User).where(User.email == payload.buyer_email))
    ).scalar_one_or_none()
    if user is None:
        user = User(email=payload.buyer_email, name=payload.buyer_name)
        session.add(user)
        await session.flush()

    amount_cents, listing_id = await _resolve_amount_and_listing_async(payload, session)

    order = Order(
        buyer_user_id=user.id,
        kind=payload.kind,
        listing_id=listing_id,
        amount_cents=amount_cents,
        currency=payload.currency,
        status="pending",
        created_at=datetime.now(UTC),
    )
    session.add(order)
    await session.commit()
    await session.refresh(order)
    return OrderRead.model_validate(order)


async def _resolve_amount_and_listing_async(
    payload: OrderCreate, session: SessionDep,
) -> tuple[int, uuid.UUID | None]:
    """Compute the order amount + canonical listing reference. Marketplace
    purchases price from the Listing row (canonical). License purchases use
    the configured `price_basic_license_usd` / `price_pro_upgrade_usd`."""

    if payload.kind == "marketplace_purchase":
        if payload.listing_id is None:
            raise AppError(
                code="missing_listing", detail="listing_id required for marketplace purchase",
                status_code=400,
            )
        listing = await session.get(Listing, payload.listing_id)
        if listing is None:
            raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
        if listing.status != "approved":
            raise AppError(
                code="listing_not_purchasable",
                detail=f"listing is in status '{listing.status}', cannot be purchased",
                status_code=400,
            )
        return (int(listing.price_cents), listing.id)

    if payload.kind == "license_basic":
        return (settings.price_basic_license_usd * 100, None)
    if payload.kind == "license_pro_upgrade":
        return (settings.price_pro_upgrade_usd * 100, None)

    raise AppError(code="unknown_kind", detail=f"unknown order kind {payload.kind!r}", status_code=400)


@router.get("/{order_id}", response_model=OrderRead)
async def get_order(order_id: uuid.UUID, session: SessionDep) -> OrderRead:
    order = await session.get(Order, order_id)
    if order is None:
        raise AppError(code="order_not_found", detail="order not found", status_code=404)
    return OrderRead.model_validate(order)


@router.get("", response_model=list[OrderRead])
async def list_orders_by_email(
    email: str,
    session: SessionDep,
) -> list[OrderRead]:
    """Lightweight per-email order list. Phase 12 replaces this with a real
    session-derived user lookup; for now we trust the query param."""

    user = (await session.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if user is None:
        return []
    stmt = select(Order).where(Order.buyer_user_id == user.id).order_by(Order.created_at.desc())
    result = await session.execute(stmt)
    return [OrderRead.model_validate(o) for o in result.scalars()]
