
from datetime import datetime
from decimal import Decimal
from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# Schema for an individual product in an order
class OrderItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0)


# Schema for creating an order
class OrderCreate(BaseModel):
    pantry_id: int = Field(gt=0)
    items: list[OrderItemCreate] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_unique_products(self) -> Self:
        product_ids = [item.product_id for item in self.items]

        if len(product_ids) != len(set(product_ids)):
            raise ValueError("A product can only appear once in an order")

        return self


# Schema for returning individual order items
class OrderItemResponse(BaseModel):
    order_item_id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    subtotal: Decimal

    model_config = ConfigDict(from_attributes=True)


# Schema for returning order information
class OrderResponse(BaseModel):
    order_id: int
    student_id: int
    pantry_id: int
    subtotal: Decimal
    discount_amount: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    status: str
    created_at: datetime | None = None
    collected_at: datetime | None = None
    reservation_expires_at: datetime | None = None
    items: list[OrderItemResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
