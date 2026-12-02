
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    Numeric,
    UniqueConstraint,
    CheckConstraint
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class Inventory(Base):
    __tablename__ = "inventory"

    __table_args__ = (
        UniqueConstraint(
            "pantry_id",
            "product_id",
            name="uq_inventory_pantry_product"
        ),
        CheckConstraint(
            "available_quantity >= 0",
            name="ck_inventory_available_nonnegative"
        ),
        CheckConstraint(
            "reserved_quantity >= 0",
            name="ck_inventory_reserved_nonnegative"
        ),
        CheckConstraint(
            "reorder_level >= 0",
            name="ck_inventory_reorder_nonnegative"
        ),
        CheckConstraint(
            "selling_price >= 0",
            name="ck_inventory_price_nonnegative"
        ),
    )

    inventory_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    pantry_id = Column(
        Integer,
        ForeignKey("pantries.pantry_id"),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.product_id"),
        nullable=False
    )

    selling_price = Column(
        Numeric(10, 2),
        nullable=False
    )

    available_quantity = Column(
        Integer,
        nullable=False,
        default=0
    )

    reserved_quantity = Column(
        Integer,
        nullable=False,
        default=0
    )

    reorder_level = Column(
        Integer,
        nullable=False,
        default=5
    )

    pantry = relationship("Pantry")
    product = relationship("Product")
