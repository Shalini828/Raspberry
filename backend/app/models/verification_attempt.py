from sqlalchemy import (
    JSON, CheckConstraint, Column, DateTime, Float, ForeignKey, Integer, String,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database.base import Base


class VerificationAttempt(Base):
    __tablename__ = "verification_attempts"

    __table_args__ = (
        CheckConstraint(
            "method IN ('institutional_email', 'id_card', 'manual')",
            name="ck_verification_attempt_method",
        ),
        CheckConstraint(
            "status IN ('processing', 'verified', 'under_review', 'rejected')",
            name="ck_verification_attempt_status",
        ),
    )

    attempt_id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.student_id"), nullable=False, index=True)

    method = Column(String(30), nullable=False)
    status = Column(String(30), nullable=False, default="processing")

    # only the fields OCR pulled out (name, enrollment no., etc.), not the full OCR text
    extracted_data = Column(JSON, nullable=True)
    match_score = Column(Float, nullable=True)
    decision_reason = Column(String(500), nullable=True)

    # private path to the uploaded ID image. Set back to NULL once the file is deleted.
    document_path = Column(String(500), nullable=True)

    reviewed_by = Column(Integer, ForeignKey("users.user_id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # foreign_keys is needed: this table has TWO links to users-related tables
    student = relationship("Student")
    reviewer = relationship("User", foreign_keys=[reviewed_by])