from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.user import UserCreate, UserResponse

from app.schemas.student import StudentProfile

class StudentRegisterRequest(UserCreate):
    university_id: int = Field(gt=0)
    hostel_id: int | None = Field(default=None, gt=0)
    student_roll_no: str = Field(min_length=2, max_length=100)

    @field_validator("student_roll_no")
    @classmethod
    def normalize_roll_no(cls, value: str) -> str:
        # "  gbu/21/cs-045 " -> "GBU/21/CS-045" so the same number can't register twice
        return value.strip().upper()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    student: StudentProfile | None = None
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserResponse
    verification_status: str | None = None   # only students have one

class MeResponse(BaseModel):
    student: StudentProfile | None = None
    user: UserResponse
    verification_status: str | None = None
