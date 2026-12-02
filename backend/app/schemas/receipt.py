
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


# Schema for returning receipt information
class ReceiptResponse(BaseModel):
    receipt_id: int
    order_id: int
    receipt_number: str
    qr_code_token: str
    redemption_status: str
    issued_at: datetime | None = None
    redeemed_at: datetime | None
    redeemed_by: int | None

    model_config = ConfigDict(from_attributes=True)


# Schema for redeeming a receipt
class ReceiptRedeem(BaseModel):
    qr_code_token: str = Field(min_length=20, max_length=255)
