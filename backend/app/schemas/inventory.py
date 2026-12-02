
from decimal import Decimal
from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


# Schema for adding inventory to a pantry
class InventoryCreate(BaseModel):
    pantry_id: int = Field(gt=0)
    product_id: int = Field(gt=0)
    selling_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    available_quantity: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=5, ge=0)


# Schema for updating inventory details
class InventoryUpdate(BaseModel):
    selling_price: Decimal | None = Field(
        default=None, ge=0, max_digits=10, decimal_places=2
    )
    reorder_level: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_update(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        return self


# Schema for returning inventory information
class InventoryResponse(BaseModel):
    inventory_id: int
    pantry_id: int
    product_id: int
    selling_price: Decimal
    available_quantity: int
    reserved_quantity: int
    reorder_level: int

    model_config = ConfigDict(from_attributes=True)
