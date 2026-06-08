from __future__ import annotations

import uuid

from pydantic import BaseModel, ConfigDict, EmailStr


class PaymentIntentRequest(BaseModel):
    order_id: uuid.UUID


class PaymentIntentResponse(BaseModel):
    client_secret: str
    payment_intent_id: str
    amount_cents: int
    currency: str


class ConnectOnboardingRequest(BaseModel):
    email: EmailStr
    return_url: str
    refresh_url: str


class ConnectOnboardingResponse(BaseModel):
    account_id: str
    onboarding_url: str


class LicenseIssued(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    license_id: uuid.UUID
    tier: str
    plaintext_key: str
