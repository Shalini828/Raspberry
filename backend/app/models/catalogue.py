from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel

from app.schemas.product import ProductResponse


class CatalogueItem(BaseModel):
    """One product as a student sees it inside a pantry (GET /pantries/{id}/products)."""
    inventory_id: int
    product: ProductResponse
    selling_price: Decimal
    available_qty: int            # sellable now: available minus expired units
    reorder_threshold: int
    expiry_date: datetime | None  # earliest non-expired batch
    is_low_stock: bool
    is_near_expiry: bool
    purchasable: bool
