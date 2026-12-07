from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from app.models.verification_attempt import VerificationAttempt
from app.services.id_card_verification import (
    save_id_card_upload,
    extract_id_card_text,
    extract_id_card_fields,
    compare_id_card_with_registry,
)
from app.core.config import settings
from app.core.deps import expire_verification_if_due, get_current_student
from app.database.connection import get_db
from app.models.student import Student
from app.models.user import User
from app.schemas.student import (
    EmailOtpConfirmRequest,
    EmailOtpRequestResponse,
    StudentProfile,
    StudentStatusResponse,
)
from app.services.email_verification import confirm_email_otp, mask_email, request_email_otp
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
        dev_otp=code if settings.EMAIL_DEBUG else None,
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

@router.post("/verify/id-card")
def submit_id_card(
    file: UploadFile = File(...),
    student: Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    # Lock the student's database row to prevent concurrent submissions.
    locked_student = db.scalar(
        select(Student)
        .where(Student.student_id == student.student_id)
        .with_for_update()
    )

    if locked_student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found",
        )

    # Check verification status.
    if locked_student.verification_status == "verified":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Your student account is already verified",
        )

    if locked_student.verification_status == "under_review":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Your ID card is already under review",
        )

    # Check maximum attempts.
    if locked_student.verification_attempts >= settings.MAX_VERIFICATION_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum verification attempts reached",
        )

    document_path = None

    try:
        # Save and validate the image.
        document_path = save_id_card_upload(
            file,
            locked_student.student_id,
        )

        # Extract text using OCR.
        raw_text = extract_id_card_text(document_path)

        # Extract structured fields.
        extracted_data = extract_id_card_fields(raw_text)

        # Compare with university registry.
        comparison = compare_id_card_with_registry(
            db,
            locked_student,
            extracted_data,
        )

        # Create verification attempt.
        attempt = VerificationAttempt(
            student_id=locked_student.student_id,
            method="id_card",
            status="under_review",
            extracted_data=extracted_data,
            match_score=comparison["name_match_score"],
            decision_reason=comparison["reason"],
            document_path=document_path,
        )

        locked_student.verification_attempts += 1
        locked_student.verification_status = "under_review"
        locked_student.verification_method = "id_card"

        db.add(attempt)
        db.commit()
        db.refresh(attempt)

        return {
            "message": "ID card submitted successfully. Awaiting admin review.",
            "attempt_id": attempt.attempt_id,
            "status": attempt.status,
            "extracted_data": extracted_data,
            "registry_match": comparison["registry_match"],
            "enrollment_match": comparison["enrollment_match"],
            "name_match_score": comparison["name_match_score"],
        }

    except Exception:
        db.rollback()

        if document_path:
            from pathlib import Path
            Path(document_path).unlink(missing_ok=True)

        raise


    