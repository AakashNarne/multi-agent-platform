from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

OrderKind = Literal["license_basic", "license_pro_upgrade", "marketplace_purchase"]
OrderStatus = Literal["pending", "paid", "refunded", "failed"]


class CartItem(BaseModel):
    listing_id: uuid.UUID


class OrderCreate(BaseModel):
    """A custom-checkout submission. The license / marketplace branch is
    determined by what's in `items` plus the optional `tier_upgrade` flag.

    Phase 11 only creates the order row with status='pending' — Phase 12 wires
    Stripe Payment Intents to actually charge."""

    buyer_email: EmailStr
    buyer_name: str = Field(min_length=1, max_length=120)
    kind: OrderKind
    listing_id: uuid.UUID | None = None
    currency: str = Field(default="usd", min_length=3, max_length=3)


class OrderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    buyer_user_id: uuid.UUID
    kind: str
    listing_id: uuid.UUID | None
    license_id: uuid.UUID | None
    amount_cents: int
    currency: str
    stripe_payment_intent_id: str | None
    stripe_checkout_session_id: str | None
    status: str
    error_message: str | None
    created_at: datetime
    updated_at: datetime
