import re
from datetime import datetime
from decimal import Decimal
from typing import Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from app.schemas.order import OrderItemCreate

_PROMO_RE = re.compile(r"^[A-Z0-9]{3,40}$")


def _clean_promo(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip().upper()
    if not _PROMO_RE.match(value):
        raise ValueError("Promo code must be 3-40 letters or digits, e.g. HOSTEL15")
    return value


# Schema for creating an offer. Datetimes must include a timezone ("...Z" or "...+05:30").
class OfferCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str | None = None
    code: str | None = Field(default=None, max_length=40)
    discount_type: Literal["percentage", "fixed"]
    discount_value: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    min_order_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    max_discount_amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    product_id: int | None = Field(default=None, gt=0)
    pantry_id: int | None = Field(default=None, gt=0)
    university_id: int | None = Field(default=None, gt=0)
    student_exclusive: bool = True
    start_at: AwareDatetime
    end_at: AwareDatetime

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        return _clean_promo(value)

    @model_validator(mode="after")
    def validate_offer(self) -> Self:
        if self.end_at <= self.start_at:
            raise ValueError("Offer end date must be after start date")
        if self.discount_type == "percentage" and self.discount_value > 100:
            raise ValueError("Percentage discount cannot exceed 100")
        return self


# Schema for updating an offer (only the fields sent are changed)
class OfferUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = None
    code: str | None = Field(default=None, max_length=40)
    discount_value: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    min_order_amount: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    max_discount_amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    is_active: bool | None = None
    start_at: AwareDatetime | None = None
    end_at: AwareDatetime | None = None

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        return _clean_promo(value)

    @model_validator(mode="after")
    def validate_update(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        for field in ("name", "discount_value", "min_order_amount", "is_active", "start_at", "end_at"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


# Schema for returning offer information
class OfferResponse(BaseModel):
    offer_id: int
    name: str
    description: str | None
    code: str | None
    discount_type: str
    discount_value: Decimal
    min_order_amount: Decimal
    max_discount_amount: Decimal | None
    product_id: int | None
    pantry_id: int | None
    university_id: int | None
    student_exclusive: bool
    start_at: datetime
    end_at: datetime
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class OfferValidateRequest(BaseModel):
    """Cart preview: does this promo code work for these items at this pantry?"""
    code: str = Field(min_length=1, max_length=40)
    pantry_id: int = Field(gt=0)
    items: list[OrderItemCreate] = Field(min_length=1, max_length=50)


class OfferValidateResponse(BaseModel):
    valid: bool
    reason: str | None = None
    offer: OfferResponse | None = None
    subtotal: Decimal
    discount_amount: Decimal
    total_after_discount: Decimal
