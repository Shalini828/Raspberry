from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.database.connection import get_db
from app.models.user import User
from app.schemas.alerts import AlertsResponse, NotifyResult, ReplenishmentRecommendation
from app.services import alert_service
from app.services import pantry_service as ps

router = APIRouter(prefix="/admin", tags=["Admin: Alerts"])

managers = require_roles(*ps.ADMIN_ROLES)
stock_staff = require_roles(*ps.STOCK_ROLES)


@router.get("/alerts", response_model=AlertsResponse)
def get_alerts(
    pantry_id: int | None = Query(None, gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(stock_staff),
):
    """Low stock, out of stock, near expiry, expired on shelf, recent count discrepancies."""
    return alert_service.get_alerts(db, pantry_id=pantry_id, pantry_ids=ps.managed_pantry_ids(db, user))


@router.post("/alerts/notify", response_model=NotifyResult)
def notify_alerts(db: Session = Depends(get_db), _user: User = Depends(managers)):
    """Create in-app notifications for current alerts. Safe to call repeatedly (e.g. from a cron)."""
    created = alert_service.notify_stock_alerts(db)
    db.commit()
    return NotifyResult(notifications_created=created)


@router.get("/replenishment/recommendations", response_model=list[ReplenishmentRecommendation])
def recommendations(
    pantry_id: int | None = Query(None, gt=0),
    lookback_days: int = Query(14, ge=1, le=90),
    cover_days: int = Query(7, ge=1, le=60),
    db: Session = Depends(get_db),
    _user: User = Depends(managers),
):
    return alert_service.replenishment_recommendations(
        db, pantry_id=pantry_id, lookback_days=lookback_days, cover_days=cover_days,
    )
