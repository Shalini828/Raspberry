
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


class InventoryTransaction(Base):
    __tablename__ = "inventory_transactions"

    __table_args__ = (
        CheckConstraint(
            "transaction_type IN "
            "('stock_in', 'sale', 'reservation', "
            "'reservation_release', 'damage', 'expiry', "
            "'adjustment', 'return')",
            name="ck_inventory_transaction_type"
        ),
        CheckConstraint(
            "quantity_change != 0",
            name="ck_inventory_transaction_quantity_nonzero"
        ),
    )

    transaction_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    inventory_id = Column(
        Integer,
        ForeignKey("inventory.inventory_id"),
        nullable=False
    )

    user_id = Column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=True
    )

    transaction_type = Column(
        String(30),
        nullable=False
    )

    quantity_change = Column(
        Integer,
        nullable=False
    )

    reference = Column(
        String(100),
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

    inventory = relationship("Inventory")
    user = relationship("User")
