from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.sql import func

from app.database.base import Base


class EmailOTP(Base):
    __tablename__ = "email_otps"

    __table_args__ = (
        CheckConstraint("attempts >= 0", name="ck_email_otp_attempts"),
    )

    otp_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id"), nullable=False, index=True)
    email = Column(String(255), nullable=False)

    # SHA-256 of the code. A DB leak must not reveal usable OTPs.
    otp_hash = Column(String(64), nullable=False)

    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, nullable=False, default=0)

    # set once used, so the same code can't be used twice
    consumed_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())