from datetime import date, datetime
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)

ReplenishmentStatus = Literal[
    "requested",
    "approved",
    "ordered",
    "partially_received",
    "received",
    "cancelled",
]


class ReplenishmentOrderItemCreate(BaseModel):
    inventory_id: int = Field(gt=0)
    requested_quantity: int = Field(gt=0, le=100_000)


class ReplenishmentOrderCreate(BaseModel):
    pantry_id: int = Field(gt=0)
    supplier_id: int = Field(gt=0)
    expected_delivery_at: datetime | None = None
    notes: str | None = None
    items: list[ReplenishmentOrderItemCreate] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_unique_inventory(self) -> Self:
        inventory_ids = [item.inventory_id for item in self.items]
        if len(inventory_ids) != len(set(inventory_ids)):
            raise ValueError("An inventory item can only appear once in an order")
        return self


class ReplenishmentOrderUpdate(BaseModel):
    # Receiving goods goes through POST /{id}/receive, not a status change
    status: Literal["approved", "ordered", "cancelled"] | None = None
    expected_delivery_at: datetime | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def validate_update(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")
        if "status" in self.model_fields_set and self.status is None:
            raise ValueError("status cannot be null")
        return self


class ReceiveLine(BaseModel):
    item_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100_000)
    expiry_date: date | None = None


class ReceiveRequest(BaseModel):
    items: list[ReceiveLine] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_unique(self) -> Self:
        ids = [line.item_id for line in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("Each item can appear only once per delivery")
        return self


class ReplenishmentItemResponse(BaseModel):
    item_id: int
    inventory_id: int
    product_id: int
    product_name: str
    requested_quantity: int
    received_quantity: int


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


class ReplenishmentOrderDetail(ReplenishmentOrderResponse):
    items: list[ReplenishmentItemResponse] = Field(default_factory=list)
