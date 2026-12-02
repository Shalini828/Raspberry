
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    CheckConstraint
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class ReplenishmentOrderItem(Base):
    __tablename__ = "replenishment_order_items"

    __table_args__ = (
        CheckConstraint(
            "requested_quantity > 0",
            name="ck_replenishment_requested_positive"
        ),
        CheckConstraint(
            "received_quantity >= 0",
            name="ck_replenishment_received_nonnegative"
        ),
        CheckConstraint(
            "received_quantity <= requested_quantity",
            name="ck_replenishment_received_not_exceed_requested"
        ),
    )

    item_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    replenishment_id = Column(
        Integer,
        ForeignKey("replenishment_orders.replenishment_id"),
        nullable=False
    )

    inventory_id = Column(
        Integer,
        ForeignKey("inventory.inventory_id"),
        nullable=False
    )

    requested_quantity = Column(
        Integer,
        nullable=False
    )

    received_quantity = Column(
        Integer,
        nullable=False,
        default=0
    )

    replenishment_order = relationship(
        "ReplenishmentOrder",
        back_populates="items"
    )

    inventory = relationship("Inventory")
