from datetime import datetime
from decimal import Decimal
from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


class ProductBundleItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(default=1, gt=0)


class ProductBundleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str | None = None
    bundle_price: Decimal = Field(
        gt=0, max_digits=10, decimal_places=2
    )
    start_at: datetime | None = None
    end_at: datetime | None = None
    items: list[ProductBundleItemCreate] = Field(
        min_length=1, max_length=50
    )

    @model_validator(mode="after")
    def validate_bundle(self) -> Self:
        if (
            self.start_at is not None
            and self.end_at is not None
            and self.end_at <= self.start_at
        ):
            raise ValueError("End date must be after start date")

        product_ids = [item.product_id for item in self.items]

        if len(product_ids) != len(set(product_ids)):
            raise ValueError("A product can only appear once in a bundle")

        return self


class ProductBundleItemResponse(BaseModel):
    bundle_item_id: int
    product_id: int
    quantity: int

    model_config = ConfigDict(from_attributes=True)


class ProductBundleResponse(BaseModel):
    bundle_id: int
    name: str
    description: str | None
    bundle_price: Decimal
    start_at: datetime | None
    end_at: datetime | None
    is_active: bool
    items: list[ProductBundleItemResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)