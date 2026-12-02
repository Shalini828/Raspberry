from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    ForeignKey,
    Time
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class Pantry(Base):
    __tablename__ = "pantries"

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

    name = Column(String(150), nullable=False)

    location = Column(String(300), nullable=True)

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