"""Low-stock and expiry alerts, reconciliation discrepancies, replenishment suggestions."""
import math
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.inventory import Inventory
from app.models.inventory_transaction import InventoryTransaction
from app.models.notification import Notification
from app.models.pantry import Pantry
from app.models.pantry_assignment import PantryAssignment
from app.models.product import Product
from app.models.replenishment_order import ReplenishmentOrder
from app.models.replenishment_order_item import ReplenishmentOrderItem
from app.models.user import User
from app.schemas.alerts import (
    AlertsResponse,
    DiscrepancyItem,
    ReplenishmentRecommendation,
    StockAlertItem,
)
from app.services.inventory_service import (
    RECONCILIATION_REF,
    near_expiry_cutoff,
    overview_query,
    utcnow,
)

OPEN_REPLENISHMENT_STATUSES = ("requested", "approved", "ordered", "partially_received")


def _alert_item(row) -> StockAlertItem:
    inventory, product, pantry_name, next_expiry, expired_qty, sellable = row
    return StockAlertItem(
        inventory_id=inventory.inventory_id,
        pantry_id=inventory.pantry_id,
        pantry_name=pantry_name,
        product_id=product.product_id,
        product_name=product.name,
        sellable_quantity=sellable,
        reserved_quantity=inventory.reserved_quantity,
        reorder_level=inventory.reorder_level,
        expired_quantity=expired_qty,
        next_expiry=next_expiry,
    )


def get_alerts(
    db: Session,
    pantry_id: int | None = None,
    limit: int = 100,
    *,
    pantry_ids: set[int] | None = None,
) -> AlertsResponse:
    """pantry_ids limits results to those pantries (None = all), e.g. an attendant's assigned pantries."""
    now = utcnow()
    q = overview_query(now)
    base = q.stmt.where(Product.is_active.is_(True), Pantry.is_active.is_(True))
    if pantry_id is not None:
        base = base.where(Inventory.pantry_id == pantry_id)
    if pantry_ids is not None:
        base = base.where(Inventory.pantry_id.in_(pantry_ids))

    def fetch(*conditions, order_by):
        rows = db.execute(base.where(*conditions).order_by(*order_by).limit(limit)).all()
        return [_alert_item(r) for r in rows]

    low_stock = fetch(q.sellable > 0, q.sellable <= Inventory.reorder_level, order_by=[q.sellable, Product.name])
    out_of_stock = fetch(q.sellable == 0, order_by=[Pantry.name, Product.name])
    near_expiry = fetch(
        q.next_expiry.is_not(None), q.next_expiry <= near_expiry_cutoff(now),
        order_by=[q.next_expiry],
    )
    expired = fetch(q.expired_qty > 0, order_by=[q.expired_qty.desc()])

    since = now - timedelta(days=settings.DISCREPANCY_LOOKBACK_DAYS)
    stmt = (
        select(InventoryTransaction, Inventory, Product.name, Pantry.name)
        .join(Inventory, Inventory.inventory_id == InventoryTransaction.inventory_id)
        .join(Product, Product.product_id == Inventory.product_id)
        .join(Pantry, Pantry.pantry_id == Inventory.pantry_id)
        .where(
            InventoryTransaction.reference == RECONCILIATION_REF,
            InventoryTransaction.created_at >= since,
        )
        .order_by(InventoryTransaction.created_at.desc())
        .limit(limit)
    )
    if pantry_id is not None:
        stmt = stmt.where(Inventory.pantry_id == pantry_id)
    if pantry_ids is not None:
        stmt = stmt.where(Inventory.pantry_id.in_(pantry_ids))
    discrepancies = [
        DiscrepancyItem(
            transaction_id=tx.transaction_id,
            inventory_id=inv.inventory_id,
            pantry_id=inv.pantry_id,
            pantry_name=pantry_name,
            product_id=inv.product_id,
            product_name=product_name,
            quantity_change=tx.quantity_change,
            notes=tx.notes,
            recorded_by=tx.user_id,
            created_at=tx.created_at,
        )
        for tx, inv, product_name, pantry_name in db.execute(stmt).all()
    ]

    return AlertsResponse(
        low_stock=low_stock,
        out_of_stock=out_of_stock,
        near_expiry=near_expiry,
        expired=expired,
        discrepancies=discrepancies,
    )


def replenishment_recommendations(
    db: Session,
    *,
    pantry_id: int | None = None,
    lookback_days: int = 14,
    cover_days: int = 7,
) -> list[ReplenishmentRecommendation]:
    """
    For every item at or below its reorder level:
      target    = enough for `cover_days` of recent sales + the reorder level as safety stock
      suggested = target - sellable now - already on order
    Sales come from 'sale' ledger entries, so they need the orders module to write them.
    """
    now = utcnow()
    since = now - timedelta(days=lookback_days)
    q = overview_query(now)

    sold = (
        select(
            InventoryTransaction.inventory_id.label("inventory_id"),
            func.sum(-InventoryTransaction.quantity_change).label("sold"),
        )
        .where(
            InventoryTransaction.transaction_type == "sale",
            InventoryTransaction.created_at >= since,
        )
        .group_by(InventoryTransaction.inventory_id)
        .subquery("sold")
    )
    on_order = (
        select(
            ReplenishmentOrderItem.inventory_id.label("inventory_id"),
            func.sum(
                ReplenishmentOrderItem.requested_quantity - ReplenishmentOrderItem.received_quantity
            ).label("on_order"),
        )
        .join(ReplenishmentOrder, ReplenishmentOrder.replenishment_id == ReplenishmentOrderItem.replenishment_id)
        .where(ReplenishmentOrder.status.in_(OPEN_REPLENISHMENT_STATUSES))
        .group_by(ReplenishmentOrderItem.inventory_id)
        .subquery("on_order")
    )

    stmt = (
        q.stmt.add_columns(
            func.coalesce(sold.c.sold, 0).label("sold"),
            func.coalesce(on_order.c.on_order, 0).label("on_order"),
        )
        .outerjoin(sold, sold.c.inventory_id == Inventory.inventory_id)
        .outerjoin(on_order, on_order.c.inventory_id == Inventory.inventory_id)
        .where(
            Product.is_active.is_(True),
            Pantry.is_active.is_(True),
            q.sellable <= Inventory.reorder_level,
        )
        .order_by(q.sellable, Product.name)
    )
    if pantry_id is not None:
        stmt = stmt.where(Inventory.pantry_id == pantry_id)

    recommendations = []
    for inventory, product, pantry_name, _next, _expired, sellable, units_sold, on_order_qty in db.execute(stmt).all():
        avg_daily = units_sold / lookback_days
        target = max(
            math.ceil(avg_daily * cover_days) + inventory.reorder_level,
            inventory.reorder_level * 2,
            1,
        )
        suggested = target - sellable - on_order_qty
        if suggested <= 0:
            continue
        recommendations.append(ReplenishmentRecommendation(
            inventory_id=inventory.inventory_id,
            pantry_id=inventory.pantry_id,
            pantry_name=pantry_name,
            product_id=product.product_id,
            product_name=product.name,
            sellable_quantity=sellable,
            reorder_level=inventory.reorder_level,
            units_sold=units_sold,
            avg_daily_sales=round(avg_daily, 2),
            on_order=on_order_qty,
            suggested_quantity=suggested,
        ))
    return recommendations


def _alert_recipients(db: Session) -> tuple[list[int], dict[int, set[int]]]:
    """Active admins (every pantry) and, per pantry, the active managers assigned to it."""
    admins = list(db.scalars(
        select(User.user_id).where(User.role == "admin", User.is_active.is_(True))
    ).all())
    managers: dict[int, set[int]] = {}
    for user_id, pantry_id in db.execute(
        select(PantryAssignment.user_id, PantryAssignment.pantry_id)
        .join(User, User.user_id == PantryAssignment.user_id)
        .where(User.role == "pantry_manager", User.is_active.is_(True))
    ).all():
        managers.setdefault(pantry_id, set()).add(user_id)
    return admins, managers


def notify_stock_alerts(db: Session, pantry_id: int | None = None) -> int:
    """
    Turn current stock alerts into in-app notifications. Run by the scheduled alert check
    (app/workers/reservation_worker.py) and by POST /admin/alerts/notify. Caller commits.
    With pantry_id, only that pantry's alerts (the "Notify staff" button); otherwise every pantry.

    Who: every active admin, and the active pantry managers assigned to that alert's pantry
    (a manager never hears about another pantry). Attendants are not notified.

    No spam: a person is not notified again about the same problem with the same item while
    an earlier notification about it is unread, or for ALERT_RENOTIFY_HOURS after it was sent.
    So a problem nobody fixes comes back at most once a day by default.
    """
    alerts = get_alerts(db, pantry_id=pantry_id, limit=500)
    admins, managers = _alert_recipients(db)
    if not admins and not managers:
        return 0

    recent_since = utcnow() - timedelta(hours=settings.ALERT_RENOTIFY_HOURS)
    already = {
        tuple(row)
        for row in db.execute(
            select(Notification.user_id, Notification.notification_type, Notification.related_entity_id).where(
                Notification.related_entity_type == "inventory",
                (Notification.is_read.is_(False)) | (Notification.created_at >= recent_since),
            )
        ).all()
    }

    groups = [
        ("out_of_stock", alerts.out_of_stock, lambda a: f"Out of stock: {a.product_name}"),
        ("low_stock", alerts.low_stock, lambda a: f"Low stock: {a.product_name} ({a.sellable_quantity} left)"),
        ("expired_stock", alerts.expired, lambda a: f"Expired stock: {a.expired_quantity} x {a.product_name}"),
        ("near_expiry", alerts.near_expiry, lambda a: f"Expiring soon: {a.product_name}"),
    ]

    created = 0
    for notification_type, items, title in groups:
        for item in items:
            recipients = set(admins) | managers.get(item.pantry_id, set())
            for user_id in sorted(recipients):
                key = (user_id, notification_type, item.inventory_id)
                if key in already:
                    continue
                db.add(Notification(
                    user_id=user_id,
                    notification_type=notification_type,
                    title=title(item)[:200],
                    message=f"{item.product_name} at {item.pantry_name}: {item.sellable_quantity} sellable, "
                            f"reorder level {item.reorder_level}.",
                    related_entity_type="inventory",
                    related_entity_id=item.inventory_id,
                ))
                already.add(key)
                created += 1
    return created
