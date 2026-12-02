
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# Schema for creating a hostel
class HostelCreate(BaseModel):
    university_id: int = Field(gt=0)
    name: str = Field(min_length=2, max_length=150)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Hostel name is too short")

        return value


# Schema for updating a hostel
class HostelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()

        if len(value) < 2:
            raise ValueError("Hostel name is too short")

        return value


# Schema for returning hostel information
class HostelResponse(BaseModel):
    hostel_id: int
    university_id: int
    name: str

    model_config = ConfigDict(from_attributes=True)
