from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class Trigger(Base, TimestampMixin):
    """A way to start a workflow run automatically.

    type='cron'    config: {"expression": "0 9 * * 1-5", "timezone": "Asia/Kolkata", "inputs": {...}}
    type='webhook' config: {"token": "tok_...", "inputs": {...}}
    """

    __tablename__ = "triggers"
    __table_args__ = (
        CheckConstraint("type IN ('cron','webhook')", name="triggers_type_check"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    workflow_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("workflows.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[str] = mapped_column(Text, nullable=False)
    enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("TRUE")
    )
    # Lookup key for webhook triggers. Null for cron. Globally unique so the
    # webhook URL alone is sufficient to identify the trigger without leaking
    # workflow ids in routes.
    webhook_token: Mapped[str | None] = mapped_column(Text, nullable=True, unique=True)
    config: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    last_fired_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
