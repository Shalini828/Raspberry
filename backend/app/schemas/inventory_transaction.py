
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# Schema for recording an inventory transaction
class InventoryTransactionCreate(BaseModel):
    inventory_id: int = Field(gt=0)
    transaction_type: Literal[
        "stock_in",
        "sale",
        "reservation",
        "reservation_release",
        "damage",
        "expiry",
        "adjustment",
        "return",
    ]
    quantity_change: int
    reference: str | None = Field(default=None, max_length=100)
    notes: str | None = None


# Schema for returning transaction information
class InventoryTransactionResponse(BaseModel):
    transaction_id: int
    inventory_id: int
    user_id: int | None
    transaction_type: str
    quantity_change: int
    reference: str | None
    notes: str | None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
