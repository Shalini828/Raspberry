"""
Admin: refunds that need attention, and retrying them.

Cancelling a paid order moves it to refund_pending, then refunds the payment straight away.
If that refund fails (or the server stopped half-way), the order stays in refund_pending with
the money not returned. Admins see those orders here and retry the refund.

Scope: only orders at pantries of the admin's universities (admin_university_assignments).
Other campuses' orders answer 404, as if they did not exist.
"""
from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_admin_universities, require_roles
from app.database.connection import get_db
from app.models.order import Order
from app.models.pantry import Pantry
from app.models.payment import Payment
from app.models.refund import Refund
from app.models.user import User
from app.schemas.payment import RefundResponse
from app.services.refund_service import process_refund

router = APIRouter(prefix="/admin/refunds", tags=["Admin: Refunds"])
require_admin = require_roles("admin")


class PendingRefund(BaseModel):
    order_id: int
    pantry_id: int
    pantry_name: str
    payment_id: int
    payment_method: str | None
    amount: Decimal
    refund_id: int | None
    refund_status: str | None          # None: no refund attempt recorded yet
    failure_reason: str | None
    last_attempt_at: datetime | None
    cancelled_at: datetime | None


class RefundRetryRequest(BaseModel):
    # Demo gateway: false records a failed attempt (to show the retry path in a demo).
    simulate_success: bool = True


@router.get("", response_model=list[PendingRefund])
def refunds_needing_attention(
    db: Session = Depends(get_db),
    university_ids: list[int] = Depends(require_admin_universities),
):
    """Cancelled orders whose payment has not been refunded yet, oldest first."""
    rows = db.execute(
        select(Order, Pantry, Payment, Refund)
        .join(Pantry, Pantry.pantry_id == Order.pantry_id)
        .join(Payment, (Payment.order_id == Order.order_id) & (Payment.status == "success"))
        .outerjoin(Refund, Refund.payment_id == Payment.payment_id)
        .where(Order.status == "refund_pending", Pantry.university_id.in_(university_ids))
        .order_by(Order.updated_at, Order.order_id)
    ).all()
    return [
        PendingRefund(
            order_id=order.order_id,
            pantry_id=pantry.pantry_id,
            pantry_name=pantry.name,
            payment_id=payment.payment_id,
            payment_method=payment.payment_method,
            amount=payment.amount,
            refund_id=refund.refund_id if refund else None,
            refund_status=refund.status if refund else None,
            failure_reason=refund.failure_reason if refund else None,
            last_attempt_at=refund.updated_at if refund else None,
            cancelled_at=order.updated_at,
        )
        for order, pantry, payment, refund in rows
    ]


@router.post("/{order_id}/retry", response_model=RefundResponse)
def retry_refund(
    order_id: int,
    request: Request,
    payload: RefundRetryRequest | None = None,
    db: Session = Depends(get_db),
    university_ids: list[int] = Depends(require_admin_universities),
    admin: User = Depends(require_admin),
):
    """Retry the refund of a cancelled order. A refund that already succeeded is never repeated."""
    payload = payload or RefundRetryRequest()
    row = db.execute(
        select(Order, Pantry)
        .join(Pantry, Pantry.pantry_id == Order.pantry_id)
        .where(Order.order_id == order_id)
    ).one_or_none()
    if row is None or row.Pantry.university_id not in university_ids:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    order = row.Order
    if order.status != "refund_pending":
        raise HTTPException(status.HTTP_409_CONFLICT, f"This order is not awaiting a refund (status: {order.status})")
    payment = db.scalar(
        select(Payment).where(Payment.order_id == order_id, Payment.status == "success")
        .order_by(Payment.payment_id)
    )
    if payment is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "This order has no successful payment to refund")

    try:
        refund = process_refund(
            db,
            payment_id=payment.payment_id,
            simulate_success=payload.simulate_success,
            user_id=admin.user_id,
            ip_address=request.client.host if request.client else None,
        )
    except ValueError as exc:   # state changed under us (e.g. another admin retried first)
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return refund
