
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    Numeric,
    DateTime,
    CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class ProductBundle(Base):
    __tablename__ = "product_bundles"

    __table_args__ = (
        CheckConstraint(
            "bundle_price > 0",
            name="ck_bundle_price_positive"
        ),
        CheckConstraint(
            "start_at IS NULL OR end_at IS NULL OR end_at > start_at",
            name="ck_bundle_valid_date_range"
        ),
    )

    bundle_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    name = Column(
        String(150),
        nullable=False
    )

    description = Column(
        Text,
        nullable=True
    )

    bundle_price = Column(
        Numeric(10, 2),
        nullable=False
    )

    start_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    end_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    is_active = Column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    items = relationship(
        "ProductBundleItem",
        back_populates="bundle",
        cascade="all, delete-orphan"
    )
