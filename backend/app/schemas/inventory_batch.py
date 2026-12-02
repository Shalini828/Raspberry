
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


# Schema for creating an inventory batch
class InventoryBatchCreate(BaseModel):
    inventory_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    expiry_date: datetime | None = None


# Schema for returning batch information
class InventoryBatchResponse(BaseModel):
    batch_id: int
    inventory_id: int
    quantity: int
    expiry_date: datetime | None
    received_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
