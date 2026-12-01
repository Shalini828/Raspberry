
from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship

from app.database.base import Base


class University(Base):
    __tablename__ = "universities"

    university_id = Column(Integer, primary_key=True, index=True)

    name = Column(String(200), nullable=False, unique=True)

    address = Column(String(500), nullable=True)

    # Relationships
    hostels = relationship(
        "Hostel",
        back_populates="university",
        cascade="all, delete-orphan"
    )

    students = relationship(
        "Student",
        back_populates="university"
    )

    pantries = relationship(
        "Pantry",
        back_populates="university"
    )
