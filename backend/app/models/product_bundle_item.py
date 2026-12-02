
from sqlalchemy import (
    Column,
    Integer,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class ProductBundleItem(Base):
    __tablename__ = "product_bundle_items"

    __table_args__ = (
        UniqueConstraint(
            "bundle_id",
            "product_id",
            name="uq_bundle_product"
        ),
        CheckConstraint(
            "quantity > 0",
            name="ck_bundle_item_quantity_positive"
        ),
    )

    bundle_item_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    bundle_id = Column(
        Integer,
        ForeignKey("product_bundles.bundle_id"),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.product_id"),
        nullable=False
    )

    quantity = Column(
        Integer,
        nullable=False,
        default=1
    )

    bundle = relationship(
        "ProductBundle",
        back_populates="items"
    )

    product = relationship("Product")
