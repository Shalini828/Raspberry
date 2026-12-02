
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    Numeric,
    CheckConstraint
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class OrderItem(Base):
    __tablename__ = "order_items"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="ck_order_item_quantity_positive"
        ),
        CheckConstraint(
            "unit_price >= 0",
            name="ck_order_item_price_nonnegative"
        ),
        CheckConstraint(
            "subtotal >= 0",
            name="ck_order_item_subtotal_nonnegative"
        ),
        CheckConstraint(
            "subtotal = quantity * unit_price",
            name="ck_order_item_subtotal_consistent"
        ),
    )

    order_item_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    order_id = Column(
        Integer,
        ForeignKey("orders.order_id"),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.product_id"),
        nullable=False
    )

    quantity = Column(
        Integer,
        nullable=False
    )

    unit_price = Column(
        Numeric(10, 2),
        nullable=False
    )

    subtotal = Column(
        Numeric(10, 2),
        nullable=False
    )

    order = relationship(
        "Order",
        back_populates="items"
    )

    product = relationship("Product")
