from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Query, status
from sqlalchemy import select

from app.api.deps import SessionDep
from app.core.errors import AppError
from app.models import Listing
from app.schemas.listing import ListingCreate, ListingRead, ListingUpdate

router = APIRouter(prefix="/listings", tags=["listings"])

# Note: Phase 11 ships listings without auth gating on POST/PATCH/DELETE.
# Phase 12 layers a real session check (NextAuth → backend bearer token →
# users.role) on top. The current creator endpoints accept a
# `seller_user_id` in the body and trust it.


@router.get("", response_model=list[ListingRead])
async def list_listings(
    session: SessionDep,
    listing_type: Literal["agent_template", "workflow_template"] | None = Query(
        default=None, alias="type",
    ),
    status_filter: Literal["draft", "pending", "approved", "rejected"]
    | None = Query(default="approved", alias="status"),
    seller_user_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[ListingRead]:
    """Public catalog. Defaults to status=approved so the marketplace can hit
    this endpoint unauthenticated and only see live listings. Pass an explicit
    ?status= from the allowed set to filter differently, or ?status= (empty) to
    list every status — any other value is a 422. Phase 12 will add a real
    creator-only view that returns the seller's drafts."""

    stmt = select(Listing).order_by(Listing.created_at.desc()).limit(limit)
    if listing_type is not None:
        stmt = stmt.where(Listing.type == listing_type)
    if status_filter is not None:
        stmt = stmt.where(Listing.status == status_filter)
    if seller_user_id is not None:
        stmt = stmt.where(Listing.seller_user_id == seller_user_id)
    result = await session.execute(stmt)
    return [ListingRead.model_validate(li) for li in result.scalars()]


@router.get("/by-slug/{slug}", response_model=ListingRead)
async def get_listing_by_slug(slug: str, session: SessionDep) -> ListingRead:
    stmt = select(Listing).where(Listing.slug == slug)
    result = await session.execute(stmt)
    listing = result.scalar_one_or_none()
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    return ListingRead.model_validate(listing)


@router.get("/{listing_id}", response_model=ListingRead)
async def get_listing(listing_id: uuid.UUID, session: SessionDep) -> ListingRead:
    listing = await session.get(Listing, listing_id)
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    return ListingRead.model_validate(listing)


@router.post("", response_model=ListingRead, status_code=status.HTTP_201_CREATED)
async def create_listing(payload: ListingCreate, session: SessionDep) -> ListingRead:
    # Slug uniqueness is enforced by the unique index on listings.slug; we
    # catch the conflict here for a cleaner 409 instead of an opaque 500.
    existing = (
        await session.execute(select(Listing).where(Listing.slug == payload.slug))
    ).scalar_one_or_none()
    if existing is not None:
        raise AppError(code="slug_taken", detail=f"slug '{payload.slug}' is taken", status_code=409)

    listing = Listing(
        seller_user_id=payload.seller_user_id,
        type=payload.type,
        name=payload.name,
        slug=payload.slug,
        description=payload.description,
        price_cents=payload.price_cents,
        currency=payload.currency,
        template_data=dict(payload.template_data),
    )
    session.add(listing)
    await session.commit()
    await session.refresh(listing)
    return ListingRead.model_validate(listing)


@router.patch("/{listing_id}", response_model=ListingRead)
async def update_listing(
    listing_id: uuid.UUID,
    payload: ListingUpdate,
    session: SessionDep,
) -> ListingRead:
    listing = await session.get(Listing, listing_id)
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    if payload.name is not None:
        listing.name = payload.name
    if payload.description is not None:
        listing.description = payload.description
    if payload.price_cents is not None:
        listing.price_cents = payload.price_cents
    if payload.status is not None:
        listing.status = payload.status
    if payload.template_data is not None:
        listing.template_data = dict(payload.template_data)
    await session.commit()
    await session.refresh(listing)
    return ListingRead.model_validate(listing)


@router.delete("/{listing_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_listing(listing_id: uuid.UUID, session: SessionDep) -> None:
    listing = await session.get(Listing, listing_id)
    if listing is None:
        raise AppError(code="listing_not_found", detail="listing not found", status_code=404)
    await session.delete(listing)
    await session.commit()
