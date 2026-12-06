"""
Inventory: batches, expiry, stock movements and reconciliation.

How the numbers fit together for one Inventory row (one product in one pantry):

    available_quantity  units on the shelf that no order holds
    reserved_quantity   units held for pending or paid orders (still physically there)
    batches             where the physical units came from, each with an expiry date;
                        sum(batch.quantity) should equal available + reserved
    sellable            available minus units in expired batches: what students can buy

Every change to quantities writes an InventoryTransaction (the stock ledger).
Functions here do NOT commit: the router commits once, so a request is all-or-nothing.
"""
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session
from sqlalchemy.sql import Select
from sqlalchemy.sql.elements import ColumnElement

from app.core.config import settings
from app.models.inventory import Inventory
from app.models.inventory_batch import InventoryBatch
from app.models.inventory_transaction import InventoryTransaction
from app.models.pantry import Pantry
from app.models.product import Product
from app.schemas.catalogue import CatalogueItem
from app.schemas.inventory_ops import InventoryRow, StockStatus
from app.schemas.product import ProductResponse

RECONCILIATION_REF = "reconciliation"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def expiry_to_datetime(day: date) -> datetime:
    """Goods are usable through their printed date: they expire at the end of that day, local time."""
    return datetime.combine(day, time(23, 59, 59), tzinfo=ZoneInfo(settings.PANTRY_TIMEZONE))


# ---------- Read side: one query for stock, expiry and sellable quantity ----------

@dataclass
class OverviewQuery:
    stmt: Select              # rows: (Inventory, Product, pantry_name, next_expiry, expired_qty, sellable_qty)
    next_expiry: ColumnElement
    expired_qty: ColumnElement
    sellable: ColumnElement


def overview_query(now: datetime) -> OverviewQuery:
    batch_stats = (
        select(
            InventoryBatch.inventory_id.label("inventory_id"),
            func.min(case((InventoryBatch.expiry_date > now, InventoryBatch.expiry_date))).label("next_expiry"),
            func.sum(case((InventoryBatch.expiry_date <= now, InventoryBatch.quantity), else_=0)).label("expired_qty"),
        )
        .where(InventoryBatch.quantity > 0)
        .group_by(InventoryBatch.inventory_id)
        .subquery("batch_stats")
    )
    expired_qty = func.coalesce(batch_stats.c.expired_qty, 0)
    sellable = func.greatest(Inventory.available_quantity - expired_qty, 0)
    stmt = (
        select(
            Inventory,
            Product,
            Pantry.name.label("pantry_name"),
            batch_stats.c.next_expiry,
            expired_qty.label("expired_qty"),
            sellable.label("sellable_qty"),
        )
        .join(Product, Product.product_id == Inventory.product_id)
        .join(Pantry, Pantry.pantry_id == Inventory.pantry_id)
        .outerjoin(batch_stats, batch_stats.c.inventory_id == Inventory.inventory_id)
    )
    return OverviewQuery(stmt, batch_stats.c.next_expiry, expired_qty, sellable)


def near_expiry_cutoff(now: datetime) -> datetime:
    return now + timedelta(days=settings.NEAR_EXPIRY_DAYS)


def apply_status_filter(q: OverviewQuery, stmt: Select, stock_status: StockStatus, now: datetime) -> Select:
    if stock_status == "in_stock":
        return stmt.where(q.sellable > Inventory.reorder_level)
    if stock_status == "low_stock":
        return stmt.where(q.sellable > 0, q.sellable <= Inventory.reorder_level)
    if stock_status == "out_of_stock":
        return stmt.where(q.sellable == 0)
    if stock_status == "near_expiry":
        return stmt.where(q.next_expiry.is_not(None), q.next_expiry <= near_expiry_cutoff(now))
    if stock_status == "expired":
        return stmt.where(q.expired_qty > 0)
    raise ValueError(f"Unknown stock status {stock_status}")


def to_inventory_row(row, now: datetime) -> InventoryRow:
    inventory, product, pantry_name, next_expiry, expired_qty, sellable = row
    return InventoryRow(
        inventory_id=inventory.inventory_id,
        pantry_id=inventory.pantry_id,
        pantry_name=pantry_name,
        product_id=product.product_id,
        product_name=product.name,
        category=product.category,
        product_is_active=product.is_active,
        selling_price=inventory.selling_price,
        available_quantity=inventory.available_quantity,
        reserved_quantity=inventory.reserved_quantity,
        sellable_quantity=sellable,
        expired_quantity=expired_qty,
        reorder_level=inventory.reorder_level,
        next_expiry=next_expiry,
        is_low_stock=0 < sellable <= inventory.reorder_level,
        is_out_of_stock=sellable == 0,
        is_near_expiry=next_expiry is not None and next_expiry <= near_expiry_cutoff(now),
    )


def to_catalogue_item(row, now: datetime, *, pantry_active: bool) -> CatalogueItem:
    inventory, product, _pantry_name, next_expiry, _expired_qty, sellable = row
    return CatalogueItem(
        inventory_id=inventory.inventory_id,
        product=ProductResponse.model_validate(product),
        selling_price=inventory.selling_price,
        available_qty=sellable,
        reorder_threshold=inventory.reorder_level,
        expiry_date=next_expiry,
        is_low_stock=0 < sellable <= inventory.reorder_level,
        is_near_expiry=next_expiry is not None and next_expiry <= near_expiry_cutoff(now),
        purchasable=pantry_active and product.is_active and sellable > 0,
    )


def sellable_quantity(db: Session, inventory: Inventory, now: datetime | None = None) -> int:
    """For the orders module: how many units of this row may be sold right now (excludes expired)."""
    now = now or utcnow()
    expired = db.scalar(
        select(func.coalesce(func.sum(InventoryBatch.quantity), 0)).where(
            InventoryBatch.inventory_id == inventory.inventory_id,
            InventoryBatch.quantity > 0,
            InventoryBatch.expiry_date <= now,
        )
    )
    return max(0, inventory.available_quantity - expired)


# ---------- Write side ----------

def lock_inventory(db: Session, inventory_id: int) -> Inventory:
    """SELECT ... FOR UPDATE, so a concurrent order or adjustment waits for us."""
    db.flush()   # sessions use autoflush=False: push pending changes before re-reading rows
    inventory = db.execute(
        select(Inventory)
        .where(Inventory.inventory_id == inventory_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()
    if inventory is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Inventory item not found")
    return inventory


def record_movement(
    db: Session,
    inventory: Inventory,
    transaction_type: str,
    quantity_change: int,
    *,
    user_id: int | None,
    reference: str | None = None,
    notes: str | None = None,
) -> InventoryTransaction:
    transaction = InventoryTransaction(
        inventory_id=inventory.inventory_id,
        user_id=user_id,
        transaction_type=transaction_type,
        quantity_change=quantity_change,
        reference=reference,
        notes=notes,
    )
    db.add(transaction)
    return transaction


def _locked_batches(
    db: Session,
    inventory_id: int,
    now: datetime,
    *,
    only_expired: bool = False,
    skip_expired: bool = False,
) -> list[InventoryBatch]:
    db.flush()
    stmt = select(InventoryBatch).where(
        InventoryBatch.inventory_id == inventory_id,
        InventoryBatch.quantity > 0,
    )
    if only_expired:
        stmt = stmt.where(InventoryBatch.expiry_date <= now)
    if skip_expired:
        stmt = stmt.where(or_(InventoryBatch.expiry_date.is_(None), InventoryBatch.expiry_date > now))
    stmt = (
        stmt.order_by(
            InventoryBatch.expiry_date.asc().nulls_last(),   # first-expiry, first-out
            InventoryBatch.received_at,
            InventoryBatch.batch_id,
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    return list(db.scalars(stmt).all())


def consume_fefo(
    db: Session,
    inventory_id: int,
    quantity: int,
    *,
    only_expired: bool = False,
    skip_expired: bool = False,
    now: datetime | None = None,
) -> int:
    """
    Take `quantity` units out of batches, earliest expiry first. Returns units taken.
    Orders module: call with skip_expired=True when a sale is completed (handover).
    """
    now = now or utcnow()
    remaining = quantity
    for batch in _locked_batches(db, inventory_id, now, only_expired=only_expired, skip_expired=skip_expired):
        if remaining <= 0:
            break
        take = min(batch.quantity, remaining)
        batch.quantity -= take
        remaining -= take
    return quantity - remaining


def stock_in(
    db: Session,
    inventory: Inventory,
    *,
    quantity: int,
    expiry_date: date | None,
    user_id: int | None,
    reference: str | None = None,
    notes: str | None = None,
) -> InventoryBatch:
    """Goods arrive: new batch, more available stock, ledger entry. `inventory` must be locked."""
    if quantity <= 0:
        raise HTTPException(422, "Quantity must be greater than zero")
    expires_at = expiry_to_datetime(expiry_date) if expiry_date else None
    if expires_at is not None and expires_at <= utcnow():
        raise HTTPException(422, "Cannot stock in goods that have already expired")

    inventory.available_quantity += quantity
    batch = InventoryBatch(inventory_id=inventory.inventory_id, quantity=quantity, expiry_date=expires_at)
    db.add(batch)
    record_movement(db, inventory, "stock_in", quantity, user_id=user_id, reference=reference, notes=notes)
    return batch


def adjust_stock(
    db: Session,
    inventory: Inventory,
    *,
    change: int,
    reason: str,
    user_id: int | None,
    notes: str | None,
) -> InventoryTransaction:
    """Manual correction: damage, expiry, return or a general adjustment. `inventory` must be locked."""
    if change == 0:
        raise HTTPException(422, "Change cannot be zero")
    if reason in ("damage", "expiry") and change > 0:
        raise HTTPException(422, f"A {reason} adjustment must be negative")
    if reason == "return" and change < 0:
        raise HTTPException(422, "A return adds stock, so it must be positive")

    if change < 0:
        if inventory.available_quantity + change < 0:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Only {inventory.available_quantity} units are free to remove "
                f"({inventory.reserved_quantity} are reserved for orders)",
            )
        inventory.available_quantity += change
        consume_fefo(db, inventory.inventory_id, -change)
    else:
        inventory.available_quantity += change
        db.add(InventoryBatch(inventory_id=inventory.inventory_id, quantity=change, expiry_date=None))

    return record_movement(db, inventory, reason, change, user_id=user_id, notes=notes)


def reconcile_stock(
    db: Session,
    inventory: Inventory,
    *,
    counted: int,
    user_id: int | None,
    notes: str | None,
) -> tuple[int, int]:
    """
    Compare a physical shelf count with the system and correct the difference.
    Returns (expected, difference). `inventory` must be locked.
    """
    expected = inventory.available_quantity + inventory.reserved_quantity
    difference = counted - expected

    if inventory.available_quantity + difference < 0:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Counted {counted} units, but {inventory.reserved_quantity} are reserved for open orders. "
            "Cancel or complete those orders before recording this count.",
        )

    if difference:
        inventory.available_quantity += difference
        record_movement(
            db, inventory, "adjustment", difference,
            user_id=user_id,
            reference=RECONCILIATION_REF,
            notes=notes or f"Physical count {counted}, system expected {expected}",
        )

    # Re-align batches with the shelf so expiry tracking stays accurate
    db.flush()
    batch_total = db.scalar(
        select(func.coalesce(func.sum(InventoryBatch.quantity), 0)).where(
            InventoryBatch.inventory_id == inventory.inventory_id,
            InventoryBatch.quantity > 0,
        )
    )
    if batch_total > counted:
        consume_fefo(db, inventory.inventory_id, batch_total - counted)
    elif batch_total < counted:
        db.add(InventoryBatch(inventory_id=inventory.inventory_id, quantity=counted - batch_total, expiry_date=None))

    return expected, difference


def write_off_expired(
    db: Session,
    inventory: Inventory,
    *,
    user_id: int | None,
    notes: str | None = None,
) -> tuple[int, int]:
    """
    Remove expired units from the shelf. Returns (written_off, still_reserved).
    Expired units held by an open order can't be removed here; resolve the order first.
    """
    now = utcnow()
    db.flush()
    expired_total = db.scalar(
        select(func.coalesce(func.sum(InventoryBatch.quantity), 0)).where(
            InventoryBatch.inventory_id == inventory.inventory_id,
            InventoryBatch.quantity > 0,
            InventoryBatch.expiry_date <= now,
        )
    )
    if expired_total == 0:
        return 0, 0

    amount = min(expired_total, inventory.available_quantity)
    if amount:
        inventory.available_quantity -= amount
        consume_fefo(db, inventory.inventory_id, amount, only_expired=True, now=now)
        record_movement(
            db, inventory, "expiry", -amount,
            user_id=user_id,
            notes=notes or "Expired stock removed from shelf",
        )
    return amount, expired_total - amount
