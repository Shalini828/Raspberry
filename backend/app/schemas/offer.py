
from datetime import datetime
from decimal import Decimal
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# Schema for creating an offer
class OfferCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str | None = None
    discount_type: Literal["percentage", "fixed"]
    discount_value: Decimal = Field(
        gt=0, max_digits=10, decimal_places=2
    )
    product_id: int | None = Field(default=None, gt=0)
    pantry_id: int | None = Field(default=None, gt=0)
    university_id: int | None = Field(default=None, gt=0)
    student_exclusive: bool = True
    start_at: datetime
    end_at: datetime

    @model_validator(mode="after")
    def validate_offer(self) -> Self:
        if self.end_at <= self.start_at:
            raise ValueError("Offer end date must be after start date")

        if (
            self.discount_type == "percentage"
            and self.discount_value > 100
        ):
            raise ValueError("Percentage discount cannot exceed 100")

        return self


# Schema for updating an offer
class OfferUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = None
    discount_value: Decimal | None = Field(
        default=None, gt=0, max_digits=10, decimal_places=2
    )
    is_active: bool | None = None
    end_at: datetime | None = None


# Schema for returning offer information
class OfferResponse(BaseModel):
    offer_id: int
    name: str
    description: str | None
    discount_type: str
    discount_value: Decimal
    product_id: int | None
    pantry_id: int | None
    university_id: int | None
    student_exclusive: bool
    start_at: datetime
    end_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
