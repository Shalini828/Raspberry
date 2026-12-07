import re
from datetime import time
from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

_CODE_RE = re.compile(r"^[A-Z0-9][A-Z0-9-]{1,28}[A-Z0-9]$")


def _clean_code(value: str) -> str:
    value = value.strip().upper()
    if not _CODE_RE.match(value):
        raise ValueError("Code must be 3-30 letters, digits or hyphens, e.g. GBU-VIV-01")
    return value


def _clean_name(value: str) -> str:
    value = value.strip()
    if len(value) < 2:
        raise ValueError("Pantry name is too short")
    return value


# Schema for creating a pantry
class PantryCreate(BaseModel):
    university_id: int = Field(gt=0)
    hostel_id: int | None = Field(default=None, gt=0)
    code: str = Field(min_length=3, max_length=30)
    name: str = Field(min_length=2, max_length=150)
    location: str | None = Field(default=None, max_length=300)
    opening_time: time | None = None
    closing_time: time | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        return _clean_code(value)

    @model_validator(mode="after")
    def validate_hours(self) -> Self:
        if (self.opening_time is None) != (self.closing_time is None):
            raise ValueError("Give both opening_time and closing_time, or neither (open 24 hours)")
        if self.opening_time is not None and self.opening_time == self.closing_time:
            raise ValueError("opening_time and closing_time cannot be the same")
        return self


# Schema for updating pantry details (only the fields sent are changed)
class PantryUpdate(BaseModel):
    code: str | None = Field(default=None, min_length=3, max_length=30)
    name: str | None = Field(default=None, min_length=2, max_length=150)
    hostel_id: int | None = Field(default=None, gt=0)
    location: str | None = Field(default=None, max_length=300)
    opening_time: time | None = None
    closing_time: time | None = None
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        return None if value is None else _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        return None if value is None else _clean_code(value)

    @model_validator(mode="after")
    def validate_update(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        for field in ("code", "name", "is_active"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


# Pantry as students see it: no qr_token, so the QR can't be faked from the API
class PantryResponse(BaseModel):
    pantry_id: int
    university_id: int
    hostel_id: int | None
    code: str
    name: str
    location: str | None
    opening_time: time | None
    closing_time: time | None
    is_active: bool
    is_open_now: bool = False

    model_config = ConfigDict(from_attributes=True)


# Pantry as admins see it
class PantryAdminResponse(PantryResponse):
    qr_token: str
    qr_payload: str = ""   # exact text encoded in the QR image


class PantryScanRequest(BaseModel):
    # Either the scanned QR text ("SCP-PANTRY:<token>") or a typed code ("GBU-VIV-01")
    code: str = Field(min_length=3, max_length=300)


class PantryScanResponse(BaseModel):
    pantry: PantryResponse
    catalogue_url: str
