
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# Schema for creating a university
class UniversityCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    address: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("University name is too short")

        return value


# Schema for updating a university
class UniversityUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    address: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()

        if len(value) < 2:
            raise ValueError("University name is too short")

        return value


# Schema for returning university information
class UniversityResponse(BaseModel):
    university_id: int
    name: str
    address: str | None

    model_config = ConfigDict(from_attributes=True)

class HostelOption(BaseModel):
    id: int
    name: str


class UniversityOption(BaseModel):
    id: int
    name: str
    short_name: str | None
    city: str | None
    email_domain: str | None
    hostels: list[HostelOption]


class UniversityListResponse(BaseModel):
    items: list[UniversityOption]