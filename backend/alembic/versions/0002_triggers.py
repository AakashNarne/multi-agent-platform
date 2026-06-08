"""triggers: cron + webhook entry points for workflows

Revision ID: 0002_triggers
Revises: 0001_business_tables
Create Date: 2026-05-28 00:00:00.000000
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0002_triggers"
down_revision: str | None = "0001_business_tables"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "triggers",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            primary_key=True,
            server_default=sa.text("gen_random_uuid()"),
        ),
        sa.Column(
            "workflow_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("workflows.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("type", sa.Text(), nullable=False),
        sa.Column(
            "enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("TRUE"),
        ),
        sa.Column("webhook_token", sa.Text(), nullable=True, unique=True),
        sa.Column(
            "config",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("last_fired_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("NOW()"),
        ),
        sa.CheckConstraint("type IN ('cron','webhook')", name="triggers_type_check"),
    )
    op.create_index("triggers_workflow_idx", "triggers", ["workflow_id"])
    op.create_index("triggers_type_idx", "triggers", ["type"])
    op.create_index("triggers_enabled_idx", "triggers", ["enabled"])

    # Reuse the set_updated_at function created in 0001.
    op.execute(
        "CREATE TRIGGER triggers_set_updated_at BEFORE UPDATE ON triggers "
        "FOR EACH ROW EXECUTE FUNCTION set_updated_at();"
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS triggers_set_updated_at ON triggers;")
    op.drop_table("triggers")
