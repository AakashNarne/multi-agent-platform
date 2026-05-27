"""business tables: users, licenses, listings, orders, payouts

Revision ID: 0001_business_tables
Revises:
Create Date: 2026-05-27 12:00:00.000000
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_business_tables"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("email", sa.Text(), nullable=False, unique=True),
        sa.Column("name", sa.Text(), nullable=True),
        sa.Column("hashed_password", sa.Text(), nullable=True),
        sa.Column("role", sa.Text(), nullable=False, server_default=sa.text("'user'")),
        sa.Column("stripe_customer_id", sa.Text(), nullable=True, unique=True),
        sa.Column("stripe_connect_account_id", sa.Text(), nullable=True, unique=True),
        sa.Column("stripe_connect_onboarded", sa.Boolean(), nullable=False,
                  server_default=sa.text("FALSE")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.CheckConstraint("role IN ('user','admin')", name="users_role_check"),
    )
    op.create_index("users_email_idx", "users", ["email"], unique=True)

    op.create_table(
        "licenses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tier", sa.Text(), nullable=False, server_default=sa.text("'basic'")),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'active'")),
        sa.Column("key_hash", sa.Text(), nullable=False, unique=True),
        sa.Column("stripe_payment_intent_id", sa.Text(), nullable=True),
        sa.Column("machine_fingerprint", sa.Text(), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("tier_changed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_validated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.CheckConstraint("tier IN ('basic','pro')", name="licenses_tier_check"),
        sa.CheckConstraint("status IN ('active','revoked')", name="licenses_status_check"),
    )
    op.create_index("licenses_user_idx", "licenses", ["user_id"])
    op.create_index("licenses_status_idx", "licenses", ["status"])

    op.create_table(
        "listings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("seller_user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("type", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("slug", sa.Text(), nullable=False, unique=True),
        sa.Column("description", sa.Text(), nullable=False, server_default=sa.text("''")),
        sa.Column("price_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.Text(), nullable=False, server_default=sa.text("'usd'")),
        sa.Column("template_data", postgresql.JSONB(astext_type=sa.Text()),
                  nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'draft'")),
        sa.Column("stripe_product_id", sa.Text(), nullable=True),
        sa.Column("stripe_price_id", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.CheckConstraint("type IN ('agent_template','workflow_template')",
                           name="listings_type_check"),
        sa.CheckConstraint("status IN ('draft','pending','approved','rejected')",
                           name="listings_status_check"),
        sa.CheckConstraint("price_cents >= 0", name="listings_price_nonnegative"),
    )
    op.create_index("listings_seller_idx", "listings", ["seller_user_id"])
    op.create_index("listings_status_idx", "listings", ["status"])
    op.create_index("listings_type_idx", "listings", ["type"])

    op.create_table(
        "orders",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("buyer_user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("listing_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("listings.id", ondelete="SET NULL"), nullable=True),
        sa.Column("license_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("licenses.id", ondelete="SET NULL"), nullable=True),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.Text(), nullable=False, server_default=sa.text("'usd'")),
        sa.Column("stripe_payment_intent_id", sa.Text(), nullable=True, unique=True),
        sa.Column("stripe_checkout_session_id", sa.Text(), nullable=True, unique=True),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'pending'")),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.CheckConstraint(
            "kind IN ('license_basic','license_pro_upgrade','marketplace_purchase')",
            name="orders_kind_check"),
        sa.CheckConstraint("status IN ('pending','paid','refunded','failed')",
                           name="orders_status_check"),
        sa.CheckConstraint("amount_cents >= 0", name="orders_amount_nonnegative"),
    )
    op.create_index("orders_buyer_idx", "orders", ["buyer_user_id"])
    op.create_index("orders_status_idx", "orders", ["status"])
    op.create_index("orders_kind_idx", "orders", ["kind"])
    op.create_index("orders_created_at_idx", "orders", [sa.text("created_at DESC")])

    op.create_table(
        "payouts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True,
                  server_default=sa.text("gen_random_uuid()")),
        sa.Column("creator_user_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.Text(), nullable=False, server_default=sa.text("'usd'")),
        sa.Column("stripe_transfer_id", sa.Text(), nullable=True, unique=True),
        sa.Column("stripe_connect_account_id", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), nullable=False, server_default=sa.text("'pending'")),
        sa.Column("source_order_ids", postgresql.JSONB(astext_type=sa.Text()),
                  nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("period_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("period_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()),
                  nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
                  server_default=sa.text("NOW()")),
        sa.CheckConstraint("status IN ('pending','paid','failed')", name="payouts_status_check"),
        sa.CheckConstraint("amount_cents >= 0", name="payouts_amount_nonnegative"),
    )
    op.create_index("payouts_creator_idx", "payouts", ["creator_user_id"])
    op.create_index("payouts_status_idx", "payouts", ["status"])

    set_updated_at = """
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'set_updated_at') THEN
        CREATE FUNCTION set_updated_at() RETURNS TRIGGER AS $body$
        BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
        $body$ LANGUAGE plpgsql;
      END IF;
    END $$;
    """
    op.execute(set_updated_at)
    for tbl in ("users", "licenses", "listings", "orders", "payouts"):
        op.execute(
            f"CREATE TRIGGER {tbl}_set_updated_at BEFORE UPDATE ON {tbl} "
            f"FOR EACH ROW EXECUTE FUNCTION set_updated_at();"
        )


def downgrade() -> None:
    for tbl in ("payouts", "orders", "listings", "licenses", "users"):
        op.execute(f"DROP TRIGGER IF EXISTS {tbl}_set_updated_at ON {tbl};")
    op.drop_table("payouts")
    op.drop_table("orders")
    op.drop_table("listings")
    op.drop_table("licenses")
    op.drop_table("users")
