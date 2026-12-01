
from sqlalchemy import Column, Integer, String, ForeignKey
from sqlalchemy.orm import relationship

from app.database.base import Base


class Hostel(Base):
    __tablename__ = "hostels"

    hostel_id = Column(Integer, primary_key=True, index=True)

    university_id = Column(
        Integer,
        ForeignKey("universities.university_id"),
        nullable=False
    )

    name = Column(String(150), nullable=False)

    # Relationships
    university = relationship(
        "University",
        back_populates="hostels"
    )

    students = relationship(
        "Student",
        back_populates="hostel"
    )
