
from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# Schema for student registration
class StudentCreate(BaseModel):
    university_id: int = Field(gt=0)
    hostel_id: int | None = Field(default=None, gt=0)
    enrollment_number: str = Field(min_length=2, max_length=100)

    @field_validator("enrollment_number")
    @classmethod
    def validate_enrollment_number(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Enrollment number is too short")

        return value


# Schema for updating student verification
class StudentVerificationUpdate(BaseModel):
    verification_status: Literal[
        "pending",
        "verified",
        "rejected",
        "under_review",
        "expired",
    ]
    verification_method: str | None = None
    verification_valid_until: datetime | None = None
    review_notes: str | None = Field(default=None, max_length=500)


# Schema for returning student information
class StudentResponse(BaseModel):
    student_id: int
    user_id: int
    university_id: int
    hostel_id: int | None
    enrollment_number: str
    verification_status: str
    verification_method: str | None
    verification_valid_until: datetime | None
    verified_at: datetime | None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
