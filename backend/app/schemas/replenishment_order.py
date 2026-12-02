from datetime import datetime
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


class ReplenishmentOrderItemCreate(BaseModel):
    inventory_id: int = Field(gt=0)
    requested_quantity: int = Field(gt=0)


class ReplenishmentOrderCreate(BaseModel):
    pantry_id: int = Field(gt=0)
    supplier_id: int = Field(gt=0)
    expected_delivery_at: datetime | None = None
    notes: str | None = None
    items: list[ReplenishmentOrderItemCreate] = Field(
        min_length=1, max_length=100
    )

    @model_validator(mode="after")
    def validate_unique_inventory(self) -> Self:
        inventory_ids = [item.inventory_id for item in self.items]

        if len(inventory_ids) != len(set(inventory_ids)):
            raise ValueError(
                "An inventory item can only appear once in an order"
            )

        return self


class ReplenishmentOrderUpdate(BaseModel):
    status: Literal[
        "requested",
        "approved",
        "ordered",
        "partially_received",
        "received",
        "cancelled",
    ]
    expected_delivery_at: datetime | None = None
    notes: str | None = None


class ReplenishmentOrderResponse(BaseModel):
    replenishment_id: int
    pantry_id: int
    supplier_id: int
    requested_by: int
    status: str
    expected_delivery_at: datetime | None
    received_at: datetime | None
    notes: str | None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)