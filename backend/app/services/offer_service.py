"""Offers (promo codes) and bundles. Bundle availability is computed from live inventory (FR-61)."""
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql import Select

from app.models.inventory import Inventory
from app.models.offer import Offer
from app.models.pantry import Pantry
from app.models.product import Product
from app.models.product_bundle import ProductBundle
from app.models.product_bundle_item import ProductBundleItem
from app.models.user import User
from app.schemas.offer import OfferResponse, OfferValidateResponse
from app.schemas.product_bundle import (
    BundleAvailabilityResponse,
    BundleComponent,
    ProductBundleItemResponse,
    ProductBundleResponse,
)
from app.services.inventory_service import overview_query, utcnow

CENT = Decimal("0.01")
ZERO = Decimal("0.00")


# ---------- Offers ----------

def active_offers_stmt(now: datetime, pantry: Pantry) -> Select:
    """Offers live right now that apply to this pantry (global, campus-wide or pantry-specific)."""
    return (
        select(Offer)
        .where(
            Offer.is_active.is_(True),
            Offer.start_at <= now,
            Offer.end_at > now,
            or_(Offer.pantry_id.is_(None), Offer.pantry_id == pantry.pantry_id),
            or_(Offer.university_id.is_(None), Offer.university_id == pantry.university_id),
        )
        .order_by(Offer.end_at)
    )


def compute_discount(offer: Offer, subtotal: Decimal, line_totals: dict[int, Decimal]) -> Decimal:
    """Discount in rupees. Product-specific offers only discount that product's line."""
    if subtotal < offer.min_order_amount:
        return ZERO
    base = line_totals.get(offer.product_id, ZERO) if offer.product_id else subtotal
    if base <= 0:
        return ZERO
    if offer.discount_type == "percentage":
        discount = base * Decimal(offer.discount_value) / 100
        if offer.max_discount_amount is not None:
            discount = min(discount, Decimal(offer.max_discount_amount))
    else:
        discount = Decimal(offer.discount_value)
    return min(discount, base).quantize(CENT, rounding=ROUND_HALF_UP)


def price_items(db: Session, pantry_id: int, items) -> tuple[Decimal, dict[int, Decimal]]:
    """Server-side prices for a cart. Never trust prices sent by the client."""
    product_ids = [item.product_id for item in items]
    prices = dict(
        db.execute(
            select(Inventory.product_id, Inventory.selling_price)
            .join(Product, Product.product_id == Inventory.product_id)
            .where(
                Inventory.pantry_id == pantry_id,
                Inventory.product_id.in_(product_ids),
                Product.is_active.is_(True),
            )
        ).all()
    )
    missing = [pid for pid in product_ids if pid not in prices]
    if missing:
        raise HTTPException(
            422,
            f"Products not sold at this pantry: {', '.join(map(str, missing))}",
        )
    line_totals = {
        item.product_id: (Decimal(prices[item.product_id]) * item.quantity).quantize(CENT)
        for item in items
    }
    return sum(line_totals.values(), ZERO), line_totals


def validate_promo(db: Session, *, user: User, pantry: Pantry, code: str, items) -> OfferValidateResponse:
    """Cart preview. The orders module must call compute_discount again when the order is placed."""
    subtotal, line_totals = price_items(db, pantry.pantry_id, items)

    def result(valid: bool, reason: str | None = None, offer: Offer | None = None, discount: Decimal = ZERO):
        return OfferValidateResponse(
            valid=valid,
            reason=reason,
            offer=OfferResponse.model_validate(offer) if offer else None,
            subtotal=subtotal,
            discount_amount=discount,
            total_after_discount=subtotal - discount,
        )

    offer = db.scalar(select(Offer).where(Offer.code == code.strip().upper()))
    if offer is None or not offer.is_active:
        return result(False, "This promo code does not exist or is no longer active")

    now = utcnow()
    if now < offer.start_at:
        return result(False, "This offer has not started yet", offer)
    if now >= offer.end_at:
        return result(False, "This offer has expired", offer)
    if offer.pantry_id is not None and offer.pantry_id != pantry.pantry_id:
        return result(False, "This code is not valid at this pantry", offer)
    if offer.university_id is not None and offer.university_id != pantry.university_id:
        return result(False, "This code is not valid on this campus", offer)
    if offer.student_exclusive and user.role != "student":
        return result(False, "This code is only for verified students", offer)
    if offer.product_id is not None and offer.product_id not in line_totals:
        product = db.get(Product, offer.product_id)
        name = product.name if product else "the offer product"
        return result(False, f"Add {name} to your cart to use this code", offer)
    if subtotal < offer.min_order_amount:
        short = (Decimal(offer.min_order_amount) - subtotal).quantize(CENT)
        return result(False, f"Add ₹{short} more to use this code", offer)

    return result(True, None, offer, compute_discount(offer, subtotal, line_totals))


# ---------- Bundles ----------

def bundle_query() -> Select:
    return select(ProductBundle).options(
        selectinload(ProductBundle.items).selectinload(ProductBundleItem.product)
    )


def to_bundle_response(bundle: ProductBundle) -> ProductBundleResponse:
    return ProductBundleResponse(
        bundle_id=bundle.bundle_id,
        name=bundle.name,
        description=bundle.description,
        bundle_price=bundle.bundle_price,
        start_at=bundle.start_at,
        end_at=bundle.end_at,
        is_active=bundle.is_active,
        items=[
            ProductBundleItemResponse(
                bundle_item_id=item.bundle_item_id,
                product_id=item.product_id,
                product_name=item.product.name,
                quantity=item.quantity,
            )
            for item in bundle.items
        ],
    )


def _stock_by_product(db: Session, pantry_id: int, product_ids: set[int], now: datetime) -> dict[int, tuple[int, Decimal]]:
    """product_id -> (sellable units, selling price) at one pantry."""
    if not product_ids:
        return {}
    q = overview_query(now)
    stock = {}
    rows = db.execute(
        q.stmt.where(Inventory.pantry_id == pantry_id, Inventory.product_id.in_(product_ids))
    ).all()
    for inventory, product, _pantry_name, _next, _expired, sellable in rows:
        stock[product.product_id] = (sellable if product.is_active else 0, Decimal(inventory.selling_price))
    return stock


def describe_bundle(bundle: ProductBundle, stock: dict[int, tuple[int, Decimal]], *, pantry_active: bool) -> BundleAvailabilityResponse:
    components = []
    regular_price = ZERO
    all_priced = True
    can_make = None
    for item in bundle.items:
        sellable, price = stock.get(item.product_id, (0, None))
        possible = sellable // item.quantity
        can_make = possible if can_make is None else min(can_make, possible)
        if price is None:
            all_priced = False
        else:
            regular_price += price * item.quantity
        components.append(BundleComponent(
            product_id=item.product_id,
            product_name=item.product.name,
            quantity=item.quantity,
            sellable_quantity=sellable,
            in_stock=sellable >= item.quantity,
        ))

    available = (can_make or 0) if pantry_active else 0
    regular = regular_price.quantize(CENT) if all_priced else None
    return BundleAvailabilityResponse(
        bundle_id=bundle.bundle_id,
        name=bundle.name,
        description=bundle.description,
        bundle_price=bundle.bundle_price,
        regular_price=regular,
        savings=(regular - Decimal(bundle.bundle_price)).quantize(CENT) if regular is not None else None,
        items=components,
        available_quantity=available,
        purchasable=available > 0,
    )


def bundles_for_pantry(db: Session, pantry: Pantry, now: datetime | None = None) -> list[BundleAvailabilityResponse]:
    now = now or utcnow()
    bundles = db.scalars(
        bundle_query()
        .where(
            ProductBundle.is_active.is_(True),
            or_(ProductBundle.start_at.is_(None), ProductBundle.start_at <= now),
            or_(ProductBundle.end_at.is_(None), ProductBundle.end_at > now),
        )
        .order_by(ProductBundle.name)
    ).all()
    product_ids = {item.product_id for bundle in bundles for item in bundle.items}
    stock = _stock_by_product(db, pantry.pantry_id, product_ids, now)
    return [describe_bundle(b, stock, pantry_active=pantry.is_active) for b in bundles]


def bundle_available_quantity(db: Session, bundle_id: int, pantry: Pantry) -> int:
    """For the orders module: how many of this bundle can be sold at this pantry right now."""
    bundle = db.scalar(bundle_query().where(ProductBundle.bundle_id == bundle_id))
    if bundle is None or not bundle.is_active:
        return 0
    now = utcnow()
    stock = _stock_by_product(db, pantry.pantry_id, {i.product_id for i in bundle.items}, now)
    return describe_bundle(bundle, stock, pantry_active=pantry.is_active).available_quantity
