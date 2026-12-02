
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    Numeric,
    DateTime,
    ForeignKey,
    CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class Offer(Base):
    __tablename__ = "offers"

    __table_args__ = (
        CheckConstraint(
            "discount_value > 0",
            name="ck_offer_discount_positive"
        ),
        CheckConstraint(
            "discount_type IN ('percentage', 'fixed')",
            name="ck_offer_discount_type"
        ),
        CheckConstraint(
            "discount_type != 'percentage' OR discount_value <= 100",
            name="ck_offer_percentage_max"
        ),
        CheckConstraint(
            "end_at > start_at",
            name="ck_offer_valid_date_range"
        ),
    )

    offer_id = Column(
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

    discount_type = Column(
        String(30),
        nullable=False
    )

    discount_value = Column(
        Numeric(10, 2),
        nullable=False
    )

    product_id = Column(
        Integer,
        ForeignKey("products.product_id"),
        nullable=True
    )

    pantry_id = Column(
        Integer,
        ForeignKey("pantries.pantry_id"),
        nullable=True
    )

    university_id = Column(
        Integer,
        ForeignKey("universities.university_id"),
        nullable=True
    )

    student_exclusive = Column(
        Boolean,
        default=True,
        nullable=False
    )

    start_at = Column(
        DateTime(timezone=True),
        nullable=False
    )

    end_at = Column(
        DateTime(timezone=True),
        nullable=False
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

    product = relationship("Product")
    pantry = relationship("Pantry")
    university = relationship("University")
