from datetime import datetime
from decimal import Decimal
from typing import Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    Field,
    model_validator,
)


class ProductBundleItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(default=1, gt=0, le=100)


def _check_items(items: list[ProductBundleItemCreate] | None) -> None:
    if items is None:
        return
    product_ids = [item.product_id for item in items]
    if len(product_ids) != len(set(product_ids)):
        raise ValueError("A product can only appear once in a bundle")


class ProductBundleCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str | None = None
    bundle_price: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    start_at: AwareDatetime | None = None
    end_at: AwareDatetime | None = None
    items: list[ProductBundleItemCreate] = Field(min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_bundle(self) -> Self:
        if self.start_at is not None and self.end_at is not None and self.end_at <= self.start_at:
            raise ValueError("End date must be after start date")
        _check_items(self.items)
        return self


class ProductBundleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = None
    bundle_price: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    start_at: AwareDatetime | None = None
    end_at: AwareDatetime | None = None
    is_active: bool | None = None
    items: list[ProductBundleItemCreate] | None = Field(default=None, min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_update(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        for field in ("name", "bundle_price", "is_active", "items"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        _check_items(self.items)
        return self


class ProductBundleItemResponse(BaseModel):
    bundle_item_id: int
    product_id: int
    product_name: str
    quantity: int


class ProductBundleResponse(BaseModel):
    bundle_id: int
    name: str
    description: str | None
    bundle_price: Decimal
    start_at: datetime | None
    end_at: datetime | None
    is_active: bool
    items: list[ProductBundleItemResponse] = Field(default_factory=list)


class BundleComponent(BaseModel):
    product_id: int
    product_name: str
    quantity: int               # units of this product per bundle
    sellable_quantity: int      # units on sale at this pantry
    in_stock: bool


class BundleAvailabilityResponse(BaseModel):
    """A bundle as a student sees it at one pantry. FR-61: availability follows inventory."""
    bundle_id: int
    name: str
    description: str | None
    bundle_price: Decimal
    regular_price: Decimal | None   # sum of component prices at this pantry
    savings: Decimal | None
    items: list[BundleComponent]
    available_quantity: int         # how many complete bundles current stock can make
    purchasable: bool
