
import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from rapidfuzz import fuzz
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.student import Student
from app.models.student_registry import StudentRegistryRecord
from app.core.config import settings
import pytesseract
import re
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_IMAGE_DIMENSION = 8000


def save_id_card_upload(upload: UploadFile, student_id: int) -> str:
    """
    Validate and securely save a student's college ID image.

    The uploaded image is re-encoded as JPEG to remove unnecessary
    metadata and avoid trusting the original filename or extension.
    """

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024

    try:
        upload.file.seek(0)
        image_bytes = upload.file.read(max_bytes + 1)

        if not image_bytes:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Uploaded image is empty",
            )

        if len(image_bytes) > max_bytes:
            raise HTTPException(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"Image must not exceed {settings.MAX_UPLOAD_MB} MB",
            )

        # Verify that the content is actually a supported image.
        try:
            with Image.open(io.BytesIO(image_bytes)) as image:
                if image.format not in ALLOWED_IMAGE_FORMATS:
                    raise HTTPException(
                        status.HTTP_400_BAD_REQUEST,
                        "Only JPEG, PNG and WEBP images are supported",
                    )

                if (
                    image.width > MAX_IMAGE_DIMENSION
                    or image.height > MAX_IMAGE_DIMENSION
                ):
                    raise HTTPException(
                        status.HTTP_400_BAD_REQUEST,
                        "Image dimensions are too large",
                    )

                image.verify()

            # Reopen after verify() and normalize orientation and color.
            with Image.open(io.BytesIO(image_bytes)) as image:
                image = ImageOps.exif_transpose(image)
                image = image.convert("RGB")

                output = io.BytesIO()
                image.save(output, format="JPEG", quality=90, optimize=True)

        except (UnidentifiedImageError, Image.DecompressionBombError, OSError):
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Uploaded file is not a valid image",
            )

        # Generate a random filename. Never trust the original filename.
        upload_dir = Path(settings.UPLOAD_DIR)
        upload_dir.mkdir(parents=True, exist_ok=True)

        filename = f"student_{student_id}_{uuid.uuid4().hex}.jpg"
        file_path = upload_dir / filename

        with file_path.open("xb") as saved_file:
            saved_file.write(output.getvalue())

        return str(file_path)

    finally:
        upload.file.seek(0)


def extract_id_card_text(document_path: str) -> str:
    """
    Extract text from a validated college ID image using Tesseract OCR.
    """

    try:
        with Image.open(document_path) as image:
            image = ImageOps.exif_transpose(image)
            image = image.convert("L")

            # Enlarge image for better OCR recognition.
            image = image.resize(
                (image.width * 2, image.height * 2),
                Image.Resampling.LANCZOS
            )

            # Improve contrast using binary thresholding.
            image = image.point(
                lambda pixel: 255 if pixel > 160 else 0
            )

            extracted_text = pytesseract.image_to_string(
                image,
                config="--psm 6"
            )

        return extracted_text.strip()

    except pytesseract.TesseractNotFoundError:
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "OCR engine is not configured correctly",
        )

    except (OSError, pytesseract.TesseractError):
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "Unable to process the uploaded ID image",
        )


def extract_id_card_fields(raw_text: str) -> dict:
    """
    Extract common student ID fields from OCR text.

    This is best-effort extraction. It does not verify the
    authenticity of the document.
    """

    lines = [
        line.strip()
        for line in raw_text.splitlines()
        if line.strip()
    ]

    extracted = {
        "name": None,
        "enrollment_number": None,
    }

    for line in lines:

        # Extract student name.
        if extracted["name"] is None:
            name_match = re.search(
                r"(?:Name|Student Name)\s*[:\-]\s*(.+)",
                line,
                re.IGNORECASE,
            )

            if name_match:
                extracted["name"] = name_match.group(1).strip()

        # Extract enrollment / roll / registration number.
        if extracted["enrollment_number"] is None:
            enrollment_match = re.search(
                r"(?:Enrollment|Enrolment|Roll|Registration|Student)"
                r"\s*(?:No\.?|Number|ID)\s*[:\-]?\s*([A-Z0-9/-]+)",
                line,
                re.IGNORECASE,
            )

            if enrollment_match:
                extracted["enrollment_number"] = (
                    enrollment_match.group(1).strip().upper()
                )

    return extracted


def compare_id_card_with_registry(
    db: Session,
    student: Student,
    extracted_data: dict,
) -> dict:
    """
    Compare OCR-extracted ID information with the student's
    submitted details and simulated university registry.

    This function provides supporting evidence only.
    It does not approve or verify the student.
    """

    extracted_name = extracted_data.get("name")
    extracted_enrollment = extracted_data.get("enrollment_number")

    if not extracted_name or not extracted_enrollment:
        return {
            "registry_match": False,
            "enrollment_match": False,
            "name_match_score": None,
            "decision": "under_review",
            "reason": "Required information could not be extracted from the ID",
        }

    # Normalize enrollment numbers.
    extracted_enrollment = extracted_enrollment.strip().upper()
    student_enrollment = student.enrollment_number.strip().upper()

    # Enrollment number must match the student's submitted details.
    enrollment_match = extracted_enrollment == student_enrollment

    if not enrollment_match:
        return {
            "registry_match": False,
            "enrollment_match": False,
            "name_match_score": None,
            "decision": "under_review",
            "reason": "OCR enrollment number does not match student profile",
        }

    # Find the record belonging to this student's university.
    registry_record = db.scalar(
    select(StudentRegistryRecord).where(
        StudentRegistryRecord.university_id == student.university_id,
        func.upper(StudentRegistryRecord.enrollment_number) == student_enrollment,
    )
)

    if registry_record is None:
        return {
            "registry_match": False,
            "enrollment_match": True,
            "name_match_score": None,
            "decision": "under_review",
            "reason": "No matching university registry record found",
        }

    # Compare names while allowing minor OCR spelling errors.
    name_score = fuzz.ratio(
        extracted_name.strip().casefold(),
        registry_record.full_name.strip().casefold(),
    )

    return {
        "registry_match": True,
        "enrollment_match": True,
        "name_match_score": round(name_score, 2),
        "decision": "under_review",
        "reason": "Registry comparison completed; admin review required",
    }
