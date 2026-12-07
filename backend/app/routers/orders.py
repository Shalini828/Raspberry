"""
Receipts for students, and the pantry counter's order queue and pickup.

    GET  /orders/{order_id}/receipt        student (own orders) or staff of that pantry
    GET  /admin/orders                     the queue: paid orders to pack and hand over
    GET  /admin/orders/{order_id}
    POST /admin/orders/{order_id}/ready    packed, waiting at the counter
    POST /admin/orders/pickup              scan the student's receipt QR to hand over
"""
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.core.listing import Page, PageParams, count_rows
from app.database.connection import get_db
from app.models.user import User
from app.schemas.order_queue import PickupRequest, QueueStatus, ReceiptDetail, StaffOrder
from app.services import pantry_service as ps
from app.services import pickup_service as pickups

router = APIRouter(prefix="/orders", tags=["Orders: Receipts"])
staff_router = APIRouter(prefix="/admin/orders", tags=["Staff: Order queue & pickup"])

counter_staff = require_roles(*ps.STAFF_ROLES)   # attendants only see their assigned pantries


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("/{order_id}/receipt", response_model=ReceiptDetail)
def get_receipt(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """The receipt for a paid order. Only the student who placed it gets the pickup QR."""
    return pickups.receipt_detail(db, user, order_id)


@staff_router.get("", response_model=Page[StaffOrder])
def order_queue(
    pantry_id: int | None = Query(None, gt=0),
    queue_status: QueueStatus | None = Query(
        None, alias="status",
        description="Leave out for the open queue (confirmed and ready, oldest first)",
    ),
    page: PageParams = Depends(),
    db: Session = Depends(get_db),
    user: User = Depends(counter_staff),
):
    stmt = pickups.queue_statement(db, user, pantry_id, queue_status)
    total = count_rows(db, stmt)
    orders = db.scalars(stmt.offset(page.offset).limit(page.page_size)).all()
    return Page(items=pickups.to_staff_orders(db, orders), total=total,
                page=page.page, page_size=page.page_size)


@staff_router.post("/pickup", response_model=StaffOrder)
def confirm_pickup(
    payload: PickupRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(counter_staff),
):
    """Hand the order over: redeems the receipt, takes the stock off the shelf and records the sale."""
    return pickups.confirm_pickup(db, user, payload.code, payload.pantry_id, ip_address=_ip(request))


@staff_router.get("/{order_id}", response_model=StaffOrder)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(counter_staff),
):
    order = pickups.load_order_for_staff(db, user, order_id)
    return pickups.to_staff_orders(db, [order])[0]


@staff_router.post("/{order_id}/ready", response_model=StaffOrder)
def mark_ready(
    order_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(counter_staff),
):
    return pickups.mark_ready(db, user, order_id, ip_address=_ip(request))
