
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey,
    Text,
    CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class ReplenishmentOrder(Base):
    __tablename__ = "replenishment_orders"

    __table_args__ = (
        CheckConstraint(
            "status IN ('requested', 'approved', 'ordered', "
            "'partially_received', 'received', 'cancelled')",
            name="ck_replenishment_order_status"
        ),
    )

    replenishment_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    pantry_id = Column(
        Integer,
        ForeignKey("pantries.pantry_id"),
        nullable=False
    )

    supplier_id = Column(
        Integer,
        ForeignKey("suppliers.supplier_id"),
        nullable=False
    )

    requested_by = Column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=False
    )

    status = Column(
        String(30),
        nullable=False,
        default="requested"
    )

    expected_delivery_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    received_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    notes = Column(
        Text,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

    items = relationship(
        "ReplenishmentOrderItem",
        back_populates="replenishment_order",
        cascade="all, delete-orphan"
    )

    pantry = relationship("Pantry")
    supplier = relationship("Supplier")
    requester = relationship("User")
