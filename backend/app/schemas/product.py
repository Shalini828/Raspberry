
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# Schema for creating a product
class ProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    description: str | None = None
    category: str = Field(min_length=2, max_length=100)
    image_url: str | None = Field(default=None, max_length=500)

    @field_validator("name", "category")
    @classmethod
    def validate_text_fields(cls, value: str) -> str:
        value = value.strip()

        if len(value) < 2:
            raise ValueError("Field must contain at least 2 characters")

        return value


# Schema for updating a product
class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    category: str | None = Field(default=None, min_length=2, max_length=100)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None

    @field_validator("name", "category")
    @classmethod
    def validate_text_fields(cls, value: str | None) -> str | None:
        if value is None:
            return value

        value = value.strip()

        if len(value) < 2:
            raise ValueError("Field must contain at least 2 characters")

        return value


# Schema for returning product information
class ProductResponse(BaseModel):
    product_id: int
    name: str
    description: str | None
    category: str
    image_url: str | None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
