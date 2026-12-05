
from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship

from app.database.base import Base


class University(Base):
    __tablename__ = "universities"

    university_id = Column(Integer, primary_key=True, index=True)

    name = Column(String(200), nullable=False, unique=True)

    address = Column(String(500), nullable=True)

    short_name = Column(String(100), nullable=True)
    
    city = Column(String(100), nullable=True)

    # e.g. "gbu.ac.in". Students verifying by email must use this domain.
    email_domain = Column(String(255), nullable=True, index=True)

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
