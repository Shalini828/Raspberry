
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.database.connection import get_db
from app.models.user import User
from app.models.student import Student
from app.models.verification_attempt import VerificationAttempt
from pydantic import BaseModel, Field
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select

from app.core.config import settings
from app.models.student import Student
from app.services.audit import log_action
from pathlib import Path
from app.core.config import settings
from fastapi.responses import FileResponse
router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/verifications/pending")
def get_pending_verifications(
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    attempts = db.scalars(
        select(VerificationAttempt)
        .where(
            VerificationAttempt.status == "under_review",
            VerificationAttempt.method == "id_card",
        )
        .order_by(VerificationAttempt.created_at.asc())
    ).all()

    return [
        {
            "attempt_id": attempt.attempt_id,
            "student_id": attempt.student_id,
            "student_name": attempt.student.user.name,
            "student_email": attempt.student.user.email,
            "university": attempt.student.university.name,
            "enrollment_number": attempt.student.enrollment_number,
            "extracted_data": attempt.extracted_data,
            "match_score": attempt.match_score,
            "decision_reason": attempt.decision_reason,
            "submitted_at": attempt.created_at,
        }
        for attempt in attempts
    ]
class VerificationRejectRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


class VerificationReviewResponse(BaseModel):
    message: str
    attempt_id: int
    student_id: int
    status: str


@router.post("/verifications/{attempt_id}/approve")
def approve_verification(
    attempt_id: int,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    # Lock the verification attempt.
    attempt = db.scalar(
        select(VerificationAttempt)
        .where(VerificationAttempt.attempt_id == attempt_id)
        .with_for_update()
    )

    if attempt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification attempt not found",
        )

    if attempt.method != "id_card" or attempt.status != "under_review":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This verification attempt is not awaiting review",
        )

    # Lock the student record too.
    student = db.scalar(
        select(Student)
        .where(Student.student_id == attempt.student_id)
        .with_for_update()
    )

    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    now = datetime.now(timezone.utc)

    try:
        # Update verification attempt.
        attempt.status = "verified"
        attempt.reviewed_by = admin.user_id
        attempt.reviewed_at = now
        attempt.decision_reason = "Student ID card approved by admin"

        # Update student verification.
        student.verification_status = "verified"
        student.verification_method = "id_card"
        student.verified_at = now
        student.verification_valid_until = (
            now + timedelta(days=settings.VERIFICATION_VALID_DAYS)
        )
        student.review_notes = None

        log_action(
            db,
            action="student_verified",
            entity_type="student",
            entity_id=student.student_id,
            user_id=admin.user_id,
            description="method=id_card; approved_by_admin",
        )

        db.commit()

        return {
            "message": "Student verification approved successfully",
            "attempt_id": attempt.attempt_id,
            "student_id": student.student_id,
            "status": student.verification_status,
        }

    except Exception:
        db.rollback()
        raise


@router.post("/verifications/{attempt_id}/reject")
def reject_verification(
    attempt_id: int,
    payload: VerificationRejectRequest,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    attempt = db.scalar(
        select(VerificationAttempt)
        .where(VerificationAttempt.attempt_id == attempt_id)
        .with_for_update()
    )

    if attempt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification attempt not found",
        )

    if attempt.method != "id_card" or attempt.status != "under_review":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This verification attempt is not awaiting review",
        )

    student = db.scalar(
        select(Student)
        .where(Student.student_id == attempt.student_id)
        .with_for_update()
    )

    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    now = datetime.now(timezone.utc)

    try:
        attempt.status = "rejected"
        attempt.reviewed_by = admin.user_id
        attempt.reviewed_at = now
        attempt.decision_reason = payload.reason.strip()

        student.verification_status = "rejected"
        student.review_notes = payload.reason.strip()
        student.verification_method = "id_card"

        log_action(
            db,
            action="student_verification_rejected",
            entity_type="student",
            entity_id=student.student_id,
            user_id=admin.user_id,
            description=f"method=id_card; reason={payload.reason.strip()}",
        )

        db.commit()

        return {
            "message": "Student verification rejected",
            "attempt_id": attempt.attempt_id,
            "student_id": student.student_id,
            "status": student.verification_status,
            "reason": student.review_notes,
        }

    except Exception:
        db.rollback()
        raise

@router.get("/verifications/{attempt_id}/document")
def view_verification_document(
    attempt_id: int,
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    attempt = db.get(VerificationAttempt, attempt_id)

    if attempt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification attempt not found",
        )

    if attempt.method != "id_card" or not attempt.document_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="ID card document not found",
        )

    upload_dir = Path(settings.UPLOAD_DIR).resolve()
    document_path = Path(attempt.document_path).resolve()

    # Ensure the requested file is inside the private upload directory.
    if not document_path.is_relative_to(upload_dir):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid document path",
        )

    if not document_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded document is no longer available",
        )

    return FileResponse(
        path=document_path,
        media_type="image/jpeg",
        filename="student_id_card.jpg",
    )
