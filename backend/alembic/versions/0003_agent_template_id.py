"""agents: template_id column so template installs are one-per-template

Revision ID: 0003_agent_template_id
Revises: 0002_triggers
Create Date: 2026-07-07 00:00:00.000000
"""
from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0003_agent_template_id"
down_revision: str | None = "0002_triggers"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("agents", sa.Column("template_id", sa.Text(), nullable=True))
    # At most one installed agent per template; NULLs (hand-made agents) are
    # unconstrained because Postgres unique indexes ignore NULL duplicates.
    op.create_index(
        "agents_template_id_key",
        "agents",
        ["template_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("agents_template_id_key", table_name="agents")
    op.drop_column("agents", "template_id")
