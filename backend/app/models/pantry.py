import secrets

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    ForeignKey,
    Integer,
    String,
    Time,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


def _generated_code() -> str:
    # Used when code isn't given (e.g. older scripts/tests). Admins can rename it later.
    return f"PANTRY-{secrets.token_hex(3).upper()}"


class Pantry(Base):
    __tablename__ = "pantries"

    __table_args__ = (
        # Codes are stored upper-case so "gbu-viv-01" and "GBU-VIV-01" are the same pantry
        CheckConstraint("code = upper(code)", name="ck_pantry_code_uppercase"),
    )

    pantry_id = Column(Integer, primary_key=True, index=True)

    university_id = Column(
        Integer,
        ForeignKey("universities.university_id"),
        nullable=False
    )

    hostel_id = Column(
        Integer,
        ForeignKey("hostels.hostel_id"),
        nullable=True
    )

    # Human-readable code printed under the QR, typed in for manual entry (e.g. GBU-VIV-01)
    code = Column(String(30), nullable=False, unique=True, index=True, default=_generated_code)

    name = Column(String(150), nullable=False)

    location = Column(String(300), nullable=True)

    # Opaque random token encoded inside the QR image. Rotating it invalidates printed QRs.
    qr_token = Column(
        String(255),
        nullable=False,
        unique=True,
        index=True
    )

    opening_time = Column(Time, nullable=True)

    closing_time = Column(Time, nullable=True)

    is_active = Column(
        Boolean,
        default=True,
        nullable=False
    )

    university = relationship(
        "University",
        back_populates="pantries"
    )

    hostel = relationship("Hostel")
