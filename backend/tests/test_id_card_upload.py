
import io

import pytest
from fastapi import HTTPException, UploadFile
from PIL import Image

from app.core.config import settings
from app.services.id_card_verification import save_id_card_upload
from datetime import date

from app.models.student import Student
from app.models.student_registry import StudentRegistryRecord
from app.services.id_card_verification import compare_id_card_with_registry
from uuid import uuid4

from sqlalchemy.orm import Session
from sqlalchemy import select
from app.database.connection import engine
from app.models.user import User
from app.models.university import University
from app.services.id_card_verification import (
    extract_id_card_text,
    extract_id_card_fields,
)

def create_test_image(image_format="JPEG"):
    image = Image.new("RGB", (400, 250), color="white")
    buffer = io.BytesIO()
    image.save(buffer, format=image_format)
    buffer.seek(0)
    return buffer.getvalue()


def test_valid_image_upload(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))

    upload = UploadFile(
        filename="college_id.png",
        file=io.BytesIO(create_test_image("PNG")),
    )

    saved_path = save_id_card_upload(upload, student_id=1)

    assert saved_path.endswith(".jpg")
    assert tmp_path.exists()

    with Image.open(saved_path) as image:
        assert image.format == "JPEG"


def test_invalid_file_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))

    upload = UploadFile(
        filename="fake.jpg",
        file=io.BytesIO(b"This is not an image"),
    )

    with pytest.raises(HTTPException) as exc:
        save_id_card_upload(upload, student_id=1)

    assert exc.value.status_code == 400


def test_empty_file_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))

    upload = UploadFile(
        filename="empty.jpg",
        file=io.BytesIO(b""),
    )

    with pytest.raises(HTTPException) as exc:
        save_id_card_upload(upload, student_id=1)

    assert exc.value.status_code == 400


def test_oversized_file_rejected(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)

    upload = UploadFile(
        filename="large.jpg",
        file=io.BytesIO(b"x" * (1024 * 1024 + 1)),
    )

    with pytest.raises(HTTPException) as exc:
        save_id_card_upload(upload, student_id=1)

    assert exc.value.status_code == 413




def test_registry_matching(db, registry_student):
    student = registry_student

    db.add(
        StudentRegistryRecord(
            university_id=student.university_id,
            enrollment_number=student.enrollment_number,
            full_name="Rahul Sharma",
            program="B.Tech Computer Science",
            valid_until=date(2027, 12, 31),
        )
    )
    db.flush()
    
    print("Student university_id:", student.university_id)
    print("Student enrollment:", repr(student.enrollment_number))

    saved_record = db.scalar(
        select(StudentRegistryRecord).where(
            StudentRegistryRecord.university_id == student.university_id,
            StudentRegistryRecord.enrollment_number == student.enrollment_number,
        )
    )

    print("Direct database lookup:", saved_record)

    result = compare_id_card_with_registry(
        db,
        student,
        {
            "name": "Rahul Sharma",
            "enrollment_number": student.enrollment_number,
        },
    )
    
    print("Registry comparison result:", result)

    assert result["registry_match"] is True
    assert result["enrollment_match"] is True
    assert result["name_match_score"] == 100
    assert result["decision"] == "under_review"


def test_registry_enrollment_mismatch(db, registry_student):
    student = registry_student

    result = compare_id_card_with_registry(
        db,
        student,
        {
            "name": "Rahul Sharma",
            "enrollment_number": "WRONG-999",
        },
    )

    assert result["enrollment_match"] is False
    assert result["registry_match"] is False
    assert result["decision"] == "under_review"


def test_registry_record_missing(db, registry_student):
    student = registry_student

    result = compare_id_card_with_registry(
        db,
        student,
        {
            "name": "Rahul Sharma",
            "enrollment_number": student.enrollment_number,
        },
    )

    assert result["enrollment_match"] is True
    assert result["registry_match"] is False
    assert result["decision"] == "under_review"


@pytest.fixture
def db():
    with engine.connect() as connection:
        transaction = connection.begin()

        session = Session(
            bind=connection,
            join_transaction_mode="create_savepoint",
        )

        try:
            yield session
        finally:
            session.close()
            transaction.rollback()


@pytest.fixture
def registry_student(db):
    unique_id = uuid4().hex

    university = University(
        name=f"ID Verification Test University {unique_id}"
    )

    user = User(
        name="Rahul Sharma",
        email=f"rahul-{unique_id}@example.com",
        password_hash="test-password",
        role="student",
    )

    db.add_all([university, user])
    db.flush()

    student = Student(
        user_id=user.user_id,
        university_id=university.university_id,
        enrollment_number=f"2026CS-{unique_id[:8]}",
        verification_status="pending",
    )

    db.add(student)
    db.flush()

    return student

import shutil

import pytesseract


def _tesseract_available() -> bool:
    try:
        pytesseract.get_tesseract_version()
        return True
    except pytesseract.TesseractNotFoundError:
        return False


def _load_font(size: int):
    from PIL import ImageFont
    # Arial on Windows, DejaVu on Linux; otherwise Pillow's built-in font (Pillow 10.1+ supports size)
    for path in ("C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


@pytest.mark.skipif(not _tesseract_available(), reason="Tesseract OCR is not installed")
def test_extract_id_card_text(tmp_path):
    image_path = tmp_path / "college_id.jpg"

    image = Image.new("RGB", (1600, 500), color="white")
    from PIL import ImageDraw

    draw = ImageDraw.Draw(image)
    font = _load_font(65)

    draw.text((80, 80), "Name: Rahul Sharma", fill="black", font=font)
    draw.text(
        (80, 220),
        "Enrollment No: 2026CS123",
        fill="black",
        font=font,
    )

    image.save(image_path, quality=100)

    extracted_text = extract_id_card_text(str(image_path))

    print("OCR extracted text:", extracted_text)

    assert "Rahul" in extracted_text
    assert "2026CS123" in extracted_text

def test_extract_id_card_fields():
    raw_text = """
    ABC University
    Name: Rahul Sharma
    Enrollment No: 2026CS123
    """

    result = extract_id_card_fields(raw_text)

    assert result["name"] == "Rahul Sharma"
    assert result["enrollment_number"] == "2026CS123"


def test_extract_id_card_fields_does_not_confuse_identity_with_student_id():
    raw_text = """
    Student Identity Card
    Name: Rahul Sharma
    Enrollment No.: TEST2026CSOO1
    Program: B.Tech Computer Science
    """

    result = extract_id_card_fields(raw_text)

    assert result["name"] == "Rahul Sharma"
    assert result["enrollment_number"] == "TEST2026CSOO1"
