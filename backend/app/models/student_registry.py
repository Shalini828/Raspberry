from sqlalchemy import Column, Date, ForeignKey, Integer, String, UniqueConstraint

from app.database.base import Base


class StudentRegistryRecord(Base):
    """
    Simulated university student records (FR-05).
    In production this would be replaced by the university's own system.
    """

    __tablename__ = "student_registry"

    __table_args__ = (
        UniqueConstraint("university_id", "enrollment_number", name="uq_registry_university_enrollment"),
    )

    record_id = Column(Integer, primary_key=True, index=True)
    university_id = Column(Integer, ForeignKey("universities.university_id"), nullable=False)

    # stored normalised: uppercase, no surrounding spaces
    enrollment_number = Column(String(100), nullable=False)

    full_name = Column(String(150), nullable=False)
    program = Column(String(150), nullable=True)

    # end of course / ID validity. After this the student is no longer eligible.
    valid_until = Column(Date, nullable=False)