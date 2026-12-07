"""Request/response schemas for admin inventory operations (Backend 2)."""
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator

StockStatus = Literal["in_stock", "low_stock", "out_of_stock", "near_expiry", "expired"]


class InventoryRow(BaseModel):
    """One pantry x product stock line for the admin inventory table."""
    inventory_id: int
    pantry_id: int
    pantry_name: str
    product_id: int
    product_name: str
    category: str
    product_is_active: bool
    selling_price: Decimal
    available_quantity: int      # not reserved (may include expired units)
    reserved_quantity: int       # held for pending/paid orders
    sellable_quantity: int       # available minus expired: what students can buy
    expired_quantity: int        # units in expired batches still on the shelf
    reorder_level: int
    next_expiry: datetime | None
    is_low_stock: bool
    is_out_of_stock: bool
    is_near_expiry: bool


class InventoryCreateRequest(BaseModel):
    """Start selling a product in a pantry, optionally with opening stock."""
    pantry_id: int = Field(gt=0)
    product_id: int = Field(gt=0)
    selling_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    reorder_level: int = Field(default=5, ge=0, le=10_000)
    initial_quantity: int = Field(default=0, ge=0, le=10_000)
    expiry_date: date | None = None


class StockInRequest(BaseModel):
    quantity: int = Field(gt=0, le=10_000)
    expiry_date: date | None = None          # printed "use by" date; None = doesn't expire
    reference: str | None = Field(default=None, max_length=100)   # e.g. supplier invoice no.
    notes: str | None = Field(default=None, max_length=500)


class AdjustRequest(BaseModel):
    """Manual stock movement. Negative = stock leaves the shelf."""
    quantity_change: int = Field(ge=-10_000, le=10_000)
    reason: Literal["damage", "expiry", "adjustment", "return"]
    notes: str = Field(min_length=3, max_length=500)   # always say why

    @field_validator("quantity_change")
    @classmethod
    def not_zero(cls, value: int) -> int:
        if value == 0:
            raise ValueError("quantity_change cannot be 0")
        return value


class ReconcileRequest(BaseModel):
    """Physical shelf count, including units set aside for orders."""
    counted_quantity: int = Field(ge=0, le=100_000)
    notes: str | None = Field(default=None, max_length=500)


class ReconcileResult(BaseModel):
    inventory: InventoryRow
    expected_quantity: int
    counted_quantity: int
    difference: int


class WriteOffResult(BaseModel):
    inventory: InventoryRow
    written_off: int
    expired_still_reserved: int   # expired units held by open orders; resolve those orders
