"""Pantry order queue, pickup and receipt responses."""
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

# confirmed = paid, being packed; ready = waiting at the counter; collected = handed over.
QueueStatus = Literal["confirmed", "ready", "collected"]


class OrderLine(BaseModel):
    product_id: int
    product_name: str
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class StaffOrder(BaseModel):
    """One order as the pantry counter sees it."""
    order_id: int
    status: str
    pantry_id: int
    pantry_name: str
    student_name: str
    enrollment_number: str
    receipt_number: str | None
    total_amount: Decimal
    item_count: int
    created_at: datetime | None
    ready_at: datetime | None
    collected_at: datetime | None
    collected_by: int | None
    items: list[OrderLine]


class PickupRequest(BaseModel):
    code: str = Field(
        min_length=1, max_length=300,
        description="Text from the student's receipt QR ('SCP-RECEIPT:<token>') or the bare token",
    )
    pantry_id: int | None = Field(
        default=None, gt=0,
        description="The counter's pantry: rejects a receipt for a different pantry",
    )


class ReceiptDetail(BaseModel):
    receipt_id: int
    receipt_number: str
    order_id: int
    redemption_status: str
    issued_at: datetime | None
    redeemed_at: datetime | None
    # Only the student who owns the order gets the QR. Staff see the receipt without it.
    qr_payload: str | None
    order_status: str
    pantry_id: int
    pantry_name: str
    pantry_code: str | None
    student_name: str
    enrollment_number: str
    payment_method: str | None
    transaction_id: str | None
    items: list[OrderLine]
    subtotal: Decimal
    discount_amount: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    ready_at: datetime | None
    collected_at: datetime | None
