from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ListingModerationAction(BaseModel):
    note: str = ""


class RefundRequest(BaseModel):
    """Phase 14 refund. When `stripe_refund=True` and the order's Stripe
    Payment Intent is present we call the Stripe Refunds API; otherwise
    just flip status='refunded' (useful for cleaning up test data)."""

    reason: str = Field(default="", max_length=500)
    stripe_refund: bool = True


class AdminStats(BaseModel):
    total_users: int
    total_orders: int
    paid_orders: int
    refunded_orders: int
    failed_orders: int
    pending_orders: int
    total_revenue_cents: int
    active_licenses: int
    listings_pending: int
    listings_approved: int
    listings_rejected: int


class AdminUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    name: str | None
    role: str
    stripe_customer_id: str | None
    stripe_connect_account_id: str | None
    stripe_connect_onboarded: bool
    created_at: datetime
    updated_at: datetime


class AdminUserRoleUpdate(BaseModel):
    role: Literal["user", "admin"]


class AdminListingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    seller_user_id: uuid.UUID
    type: str
    name: str
    slug: str
    description: str
    price_cents: int
    currency: str
    status: str
    template_data: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class AdminOrderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    buyer_user_id: uuid.UUID
    kind: str
    listing_id: uuid.UUID | None
    license_id: uuid.UUID | None
    amount_cents: int
    currency: str
    status: str
    stripe_payment_intent_id: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime
