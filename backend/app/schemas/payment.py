
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# Schema for initiating a payment
class PaymentCreate(BaseModel):
    order_id: int = Field(gt=0)
    payment_method: Literal["upi", "card", "net_banking", "wallet"]


# Schema for returning payment information
class PaymentResponse(BaseModel):
    payment_id: int
    order_id: int
    amount: float
    payment_method: str
    transaction_id: str | None
    status: Literal["pending", "success", "failed", "refunded"]
    failure_reason: str | None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
