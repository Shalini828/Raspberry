from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import expire_verification_if_due, get_current_student
from app.database.connection import get_db
from app.models.student import Student
from app.schemas.student import StudentProfile, StudentStatusResponse

router = APIRouter(prefix="/students", tags=["Students"])


@router.get("/status", response_model=StudentStatusResponse)
def verification_status(
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    expire_verification_if_due(student, db)
    profile = StudentProfile.from_student(student)

    return StudentStatusResponse(
        status=student.verification_status,
        rejection_reason=profile.rejection_reason,
        institutional_email_verified=student.institutional_email_verified,
        verification_method=student.verification_method,
        valid_until=student.verification_valid_until,
        attempts_used=student.verification_attempts,
        attempts_remaining=max(0, settings.MAX_VERIFICATION_ATTEMPTS - student.verification_attempts),
    )