import re
from dataclasses import dataclass, field
from datetime import date

from rapidfuzz import fuzz, utils
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.student import Student
from app.models.student_registry import StudentRegistryRecord

NAME_VERIFIED = 85   # name similarity (0-100) needed for automatic approval
NAME_REVIEW = 60     # below this the card is rejected
ROLL_REVIEW = 80     # roll number "almost" on the card -> a human checks

# "Name: Test Student", "Student Name - Test Student", "NAME. Test Student"
_NAME_LINE = re.compile(r"^\s*(?:student\s*)?name\s*[:\-.]?\s*(.+)$", re.IGNORECASE)


@dataclass
class MatchResult:
    decision: str                  # verified | under_review | rejected
    reason: str
    score: float | None = None
    extracted: dict = field(default_factory=dict)
    valid_until: date | None = None
    appealable: bool = True        # False = no point sending to manual review


def _compact(value: str) -> str:
    """Uppercase letters and digits only: 'gbu-21 cs/001' -> 'GBU21CS001'."""
    return re.sub(r"[^A-Z0-9]", "", value.upper())


def _find_name(text: str) -> str | None:
    for line in text.splitlines():
        match = _NAME_LINE.match(line)
        if match:
            return match.group(1).strip()
    return None


def match_id_card(db: Session, student: Student, text: str | None) -> MatchResult:
    if not text or not text.strip():
        return MatchResult("under_review", "The card could not be read automatically")

    record = db.scalar(select(StudentRegistryRecord).where(
        StudentRegistryRecord.university_id == student.university_id,
        StudentRegistryRecord.enrollment_number == student.enrollment_number,
    ))
    if record is None:
        return MatchResult("under_review", "Enrollment number not found in university records")

    if record.valid_until < date.today():
        return MatchResult("rejected", "University records show your course has ended", appealable=False)

    # 1. Is the student's enrollment number printed on the card?
    roll = _compact(student.enrollment_number)
    card = _compact(text)
    roll_score = 100.0 if roll in card else fuzz.partial_ratio(roll, card)

    # 2. Does the name on the card match the university's records?
    found_name = _find_name(text)
    if found_name:
        name_score = fuzz.token_sort_ratio(record.full_name, found_name, processor=utils.default_process)
    else:
        name_score = fuzz.partial_ratio(record.full_name, text, processor=utils.default_process)

    result = MatchResult(
        decision="rejected",
        reason="The card does not match your registered details",
        score=round(min(roll_score, name_score), 1),
        # store only what an admin needs to see, never the full OCR text
        extracted={"name_on_card": found_name, "enrollment_found": roll_score == 100.0},
        valid_until=record.valid_until,
    )
    if roll_score == 100.0 and name_score >= NAME_VERIFIED:
        result.decision, result.reason = "verified", "ID card matched university records"
    elif roll_score >= ROLL_REVIEW and name_score >= NAME_REVIEW:
        result.decision, result.reason = "under_review", "Card partly matched; sent for manual review"
    return result