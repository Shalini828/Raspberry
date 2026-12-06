from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.sql import func

from app.database.base import Base


class PaymentWebhookEvent(Base):
    __tablename__ = "payment_webhook_events"

    __table_args__ = (
        UniqueConstraint(
            "event_id",
            name="uq_payment_webhook_event_id",
        ),
    )

    webhook_event_id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    event_id = Column(
        String(255),
        nullable=False,
    )

    payment_id = Column(
        Integer,
        ForeignKey("payments.payment_id"),
        nullable=False,
    )

    event_type = Column(
        String(100),
        nullable=False,
    )

    processing_status = Column(
        String(30),
        nullable=False,
        default="received",
    )

    received_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    processed_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )