from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class Receipt(Base):
    __tablename__ = "receipts"

    receipt_id = Column(Integer, primary_key=True, index=True)

    order_id = Column(
        Integer,
        ForeignKey("orders.order_id"),
        nullable=False,
        unique=True
    )

    receipt_number = Column(
        String(100),
        nullable=False,
        unique=True
    )

    qr_code_token = Column(
        String(255),
        nullable=False,
        unique=True
    )

    redemption_status = Column(
        String(30),
        nullable=False,
        default="unused"
    )

    issued_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    redeemed_at = Column(DateTime(timezone=True), nullable=True)

    redeemed_by = Column(
        Integer,
        ForeignKey("users.user_id"),
        nullable=True
    )

    order = relationship("Order")
    attendant = relationship("User")