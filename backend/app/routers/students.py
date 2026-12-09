from fastapi import APIRouter, Depends, File, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import expire_verification_if_due, get_current_student
from app.database.connection import get_db
from app.models.student import Student
from app.models.user import User
from app.models.verification_attempt import VerificationAttempt
from app.schemas.student import (
    EmailOtpConfirmRequest,
    EmailOtpRequestResponse,
    IdCardVerificationResponse,
    StudentProfile,
    StudentStatusResponse,
)
from app.services.email_verification import confirm_email_otp, mask_email, request_email_otp
from app.services.id_verification import verify_with_id_card

router = APIRouter(prefix="/students", tags=["Students"])

def _latest_id_card_attempt(db: Session, student_id: int) -> VerificationAttempt | None:
    return db.scalar(
        select(VerificationAttempt)
        .where(
            VerificationAttempt.student_id == student_id,
            VerificationAttempt.method == "id_card",
        )
        .order_by(VerificationAttempt.created_at.desc(), VerificationAttempt.attempt_id.desc())
        .limit(1)
    )


@router.get("/status", response_model=StudentStatusResponse)
def verification_status(
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    expire_verification_if_due(student, db)
    profile = StudentProfile.from_student(student)
    latest_document = _latest_id_card_attempt(db, student.student_id)

    return StudentStatusResponse(
        status=student.verification_status,
        rejection_reason=profile.rejection_reason,
        institutional_email_verified=student.institutional_email_verified,
        verification_method=student.verification_method,
        valid_until=student.verification_valid_until,
        attempts_used=student.verification_attempts,
        attempts_remaining=max(0, settings.MAX_VERIFICATION_ATTEMPTS - student.verification_attempts),
        document_review_status=latest_document.status if latest_document else None,
        document_rejection_reason=(
            latest_document.decision_reason
            if latest_document and latest_document.status == "rejected"
            else None
        ),
        document_submitted_at=latest_document.created_at if latest_document else None,
    )


@router.post("/verify/email/request", response_model=EmailOtpRequestResponse)
def request_email_code(
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    user: User = student.user
    code = request_email_otp(db, user, student)

    return EmailOtpRequestResponse(
        message="Verification code sent",
        sent_to=mask_email(user.email),
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        dev_otp=code if settings.EMAIL_DEBUG and settings.APP_ENV in ("development", "test") else None,
    )


@router.post("/verify/email/confirm", response_model=StudentProfile)
def confirm_email_code(
    payload: EmailOtpConfirmRequest,
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    confirm_email_otp(db, student.user, student, payload.otp)
    db.refresh(student)
    return StudentProfile.from_student(student)


@router.post("/verify/id-card", response_model=IdCardVerificationResponse)
def verify_id_card(
    request: Request,
    file: UploadFile = File(..., description="Photo of your student ID card (JPEG, PNG or WEBP, max 5 MB)"),
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    attempt = verify_with_id_card(db, student, file,
                                  ip_address=request.client.host if request.client else None)
    return IdCardVerificationResponse(
        status=attempt.status,
        message=attempt.decision_reason,
        match_score=attempt.match_score,
        attempts_remaining=max(0, settings.MAX_VERIFICATION_ATTEMPTS - student.verification_attempts),
    )
