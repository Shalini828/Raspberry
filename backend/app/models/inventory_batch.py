from sqlalchemy import (
    Column,
    Integer,
    DateTime,
    ForeignKey,
    CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class InventoryBatch(Base):
    __tablename__ = "inventory_batches"

    __table_args__ = (
        CheckConstraint(
            "quantity >= 0",
            name="ck_batch_quantity_nonnegative"
        ),
    )

    batch_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    inventory_id = Column(
        Integer,
        ForeignKey("inventory.inventory_id"),
        nullable=False
    )

    quantity = Column(
        Integer,
        nullable=False
    )

    expiry_date = Column(
        DateTime(timezone=True),
        nullable=True
    )

    received_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    inventory = relationship("Inventory")