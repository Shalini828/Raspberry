from datetime import datetime

from pydantic import BaseModel


class StockAlertItem(BaseModel):
    inventory_id: int
    pantry_id: int
    pantry_name: str
    product_id: int
    product_name: str
    sellable_quantity: int
    reserved_quantity: int
    reorder_level: int
    expired_quantity: int
    next_expiry: datetime | None


class DiscrepancyItem(BaseModel):
    transaction_id: int
    inventory_id: int
    pantry_id: int
    pantry_name: str
    product_id: int
    product_name: str
    quantity_change: int        # counted minus expected
    notes: str | None
    recorded_by: int | None
    created_at: datetime | None


class AlertsResponse(BaseModel):
    low_stock: list[StockAlertItem]
    out_of_stock: list[StockAlertItem]
    near_expiry: list[StockAlertItem]
    expired: list[StockAlertItem]
    discrepancies: list[DiscrepancyItem]


class ReplenishmentRecommendation(BaseModel):
    inventory_id: int
    pantry_id: int
    pantry_name: str
    product_id: int
    product_name: str
    sellable_quantity: int
    reorder_level: int
    units_sold: int             # in the lookback window
    avg_daily_sales: float
    on_order: int               # already requested from suppliers, not yet received
    suggested_quantity: int


class NotifyResult(BaseModel):
    notifications_created: int
