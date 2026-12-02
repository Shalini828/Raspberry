
from datetime import time

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# Schema for creating a pantry
class PantryCreate(BaseModel):
    university_id: int = Field(gt=0)
    hostel_id: int | None = Field(default=None, gt=0)
    name: str = Field(min_length=2, max_length=150)
    location: str | None = Field(default=None, max_length=300)
    opening_time: time | None = None
    closing_time: time | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Pantry name is too short")

        return value


# Schema for updating pantry details
class PantryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    location: str | None = Field(default=None, max_length=300)
    opening_time: time | None = None
    closing_time: time | None = None
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()

        if len(value) < 2:
            raise ValueError("Pantry name is too short")

        return value


# Schema for returning pantry information
class PantryResponse(BaseModel):
    pantry_id: int
    university_id: int
    hostel_id: int | None
    name: str
    location: str | None
    qr_token: str
    opening_time: time | None
    closing_time: time | None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
