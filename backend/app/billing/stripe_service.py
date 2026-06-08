from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.core.config import settings
from app.core.logging import get_logger

log = get_logger(__name__)


@dataclass(slots=True)
class PaymentIntentResult:
    """Returned to the storefront so it can complete the card-collection step
    via Stripe Elements client-side. `client_secret` is short-lived and
    scoped to this single intent."""

    client_secret: str
    payment_intent_id: str  # Always carries the `pi_` prefix per CLAUDE.md.


class StripeService:
    """Thin wrapper around the Stripe Python SDK. Lazy SDK import keeps the
    backend importable even when the `stripe` package isn't installed yet
    (matches the LLM-provider pattern)."""

    def __init__(self, *, secret_key: str, webhook_secret: str) -> None:
        self.secret_key = secret_key
        self.webhook_secret = webhook_secret

    def _client(self) -> Any:
        try:
            import stripe
        except ImportError as exc:
            raise RuntimeError(
                "stripe SDK not installed — `pip install stripe`",
            ) from exc
        stripe.api_key = self.secret_key
        return stripe

    def create_payment_intent(
        self,
        *,
        amount_cents: int,
        currency: str,
        order_id: str,
        kind: str,
        application_fee_cents: int | None = None,
        on_behalf_of: str | None = None,
        transfer_destination: str | None = None,
    ) -> PaymentIntentResult:
        """One-time charge. For marketplace purchases pass
        `application_fee_cents` + `transfer_destination` (a `acct_` ID from
        the creator's connected account) so Stripe handles the platform-fee
        split atomically. License purchases skip both — the platform IS the
        seller of record."""

        stripe = self._client()
        kwargs: dict[str, Any] = {
            "amount": amount_cents,
            "currency": currency,
            "automatic_payment_methods": {"enabled": True},
            "metadata": {"order_id": order_id, "kind": kind},
        }
        if transfer_destination is not None:
            if not transfer_destination.startswith("acct_"):
                raise ValueError(
                    "transfer_destination must be an acct_… Connect ID; "
                    "stripping the prefix is never allowed",
                )
            kwargs["transfer_data"] = {"destination": transfer_destination}
            if on_behalf_of is not None:
                kwargs["on_behalf_of"] = on_behalf_of
            if application_fee_cents is not None and application_fee_cents > 0:
                kwargs["application_fee_amount"] = application_fee_cents

        intent = stripe.PaymentIntent.create(**kwargs)
        # Stripe IDs come with their `pi_` prefix already — never strip.
        return PaymentIntentResult(
            client_secret=intent.client_secret,
            payment_intent_id=intent.id,
        )

    def construct_event(self, *, payload: bytes, signature: str) -> dict[str, Any]:
        """Verify the Stripe-Signature header against the webhook secret
        before returning the parsed event. Per CLAUDE.md this signature
        check is NEVER disabled — tests use Stripe's test fixtures."""

        if not self.webhook_secret:
            raise RuntimeError(
                "STRIPE_WEBHOOK_SECRET is not configured; refusing to "
                "construct event without signature verification",
            )
        stripe = self._client()
        event = stripe.Webhook.construct_event(
            payload, signature, self.webhook_secret,
        )
        # Normalise to a plain dict so downstream consumers don't depend on
        # the stripe SDK object types.
        return dict(event)

    def create_connect_account_link(
        self, *, account_id: str, refresh_url: str, return_url: str,
    ) -> str:
        """Stripe Connect onboarding link for a creator. Returns the URL the
        creator visits to fill in payout details. account_id MUST keep its
        `acct_` prefix."""

        if not account_id.startswith("acct_"):
            raise ValueError("account_id must keep its acct_ prefix")
        stripe = self._client()
        link = stripe.AccountLink.create(
            account=account_id,
            refresh_url=refresh_url,
            return_url=return_url,
            type="account_onboarding",
        )
        return str(link.url)

    def create_connect_account(self, *, email: str, country: str = "US") -> str:
        """Create an Express Connect account for a new creator. Returns the
        Stripe account id (acct_…) — caller stores it on users.stripe_connect_account_id."""

        stripe = self._client()
        account = stripe.Account.create(
            type="express",
            email=email,
            country=country,
            capabilities={
                "transfers": {"requested": True},
                "card_payments": {"requested": True},
            },
        )
        return str(account.id)


def get_stripe_service() -> StripeService:
    return StripeService(
        secret_key=settings.stripe_secret_key,
        webhook_secret=settings.stripe_webhook_secret,
    )
