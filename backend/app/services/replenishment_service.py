"""Supplier restock orders: status workflow and receiving goods into inventory."""
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.inventory import Inventory
from app.models.replenishment_order import ReplenishmentOrder
from app.models.replenishment_order_item import ReplenishmentOrderItem
from app.schemas.replenishment_order import (
    ReplenishmentItemResponse,
    ReplenishmentOrderDetail,
    ReplenishmentOrderResponse,
)
from app.services.inventory_service import lock_inventory, stock_in, utcnow

# Which status changes PATCH allows. Receiving uses POST /receive instead.
ALLOWED_TRANSITIONS = {
    "requested": {"approved", "cancelled"},
    "approved": {"ordered", "cancelled"},
    "ordered": {"cancelled"},
    "partially_received": {"cancelled"},
    "received": set(),
    "cancelled": set(),
}
RECEIVABLE_STATUSES = ("approved", "ordered", "partially_received")


def order_query():
    return select(ReplenishmentOrder).options(
        selectinload(ReplenishmentOrder.items)
        .selectinload(ReplenishmentOrderItem.inventory)
        .selectinload(Inventory.product)
    )


def get_order_or_404(db: Session, replenishment_id: int, *, lock: bool = False) -> ReplenishmentOrder:
    stmt = order_query().where(ReplenishmentOrder.replenishment_id == replenishment_id)
    if lock:
        stmt = stmt.with_for_update(of=ReplenishmentOrder)
    order = db.scalar(stmt)
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Replenishment order not found")
    return order


def change_status(order: ReplenishmentOrder, new_status: str) -> None:
    if new_status == order.status:
        return
    if new_status not in ALLOWED_TRANSITIONS.get(order.status, set()):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Cannot move a replenishment order from '{order.status}' to '{new_status}'",
        )
    order.status = new_status


def receive_items(db: Session, order: ReplenishmentOrder, lines, *, user_id: int) -> None:
    """Record a (possibly partial) delivery. Each line becomes a stock-in with its own expiry date."""
    if order.status not in RECEIVABLE_STATUSES:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Goods can't be received for an order that is '{order.status}'",
        )

    items_by_id = {item.item_id: item for item in order.items}
    for line in lines:
        item = items_by_id.get(line.item_id)
        if item is None:
            raise HTTPException(
                422,
                f"Item {line.item_id} is not part of this replenishment order",
            )
        if item.received_quantity + line.quantity > item.requested_quantity:
            raise HTTPException(
                422,
                f"Item {line.item_id}: receiving {line.quantity} would exceed the "
                f"{item.requested_quantity - item.received_quantity} still outstanding",
            )
        inventory = lock_inventory(db, item.inventory_id)
        stock_in(
            db, inventory,
            quantity=line.quantity,
            expiry_date=line.expiry_date,
            user_id=user_id,
            reference=f"replenishment:{order.replenishment_id}",
            notes=f"Delivery from supplier #{order.supplier_id}",
        )
        item.received_quantity += line.quantity

    if all(item.received_quantity >= item.requested_quantity for item in order.items):
        order.status = "received"
        order.received_at = utcnow()
    else:
        order.status = "partially_received"


def to_detail(order: ReplenishmentOrder) -> ReplenishmentOrderDetail:
    header = ReplenishmentOrderResponse.model_validate(order)
    return ReplenishmentOrderDetail(**header.model_dump(), items=[
        ReplenishmentItemResponse(
            item_id=item.item_id,
            inventory_id=item.inventory_id,
            product_id=item.inventory.product_id,
            product_name=item.inventory.product.name,
            requested_quantity=item.requested_quantity,
            received_quantity=item.received_quantity,
        )
        for item in order.items
    ])
