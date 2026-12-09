from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.database.connection import get_db
from app.models.user import User
from app.schemas.alerts import AlertsResponse, NotifyResult, ReplenishmentRecommendation
from app.services import alert_service
from app.services import pantry_service as ps
from app.services.audit import log_action

router = APIRouter(prefix="/admin", tags=["Admin: Alerts"])

managers = require_roles(*ps.ADMIN_ROLES)
admins = require_roles("admin")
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
def notify_alerts(
    request: Request,
    pantry_id: int | None = Query(None, gt=0),
    db: Session = Depends(get_db),
    user: User = Depends(managers),
):
    """Create in-app notifications for current alerts ("Notify staff").
    With pantry_id: that pantry's alerts only; a manager may do this for a pantry they are assigned to.
    Without it: every pantry, so admins only. Who hears and the no-repeat rule are the same as
    the scheduled check. Safe to call repeatedly."""
    if pantry_id is None:
        if user.role != "admin":
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Choose a pantry to notify its staff")
    else:
        ps.get_pantry_or_404(db, pantry_id)
        ps.ensure_can_manage_pantry(db, user, pantry_id)
    created = alert_service.notify_stock_alerts(db, pantry_id=pantry_id)
    log_action(db, action="alerts_notify", entity_type="pantry", entity_id=pantry_id,
               user_id=user.user_id, ip_address=request.client.host if request.client else None,
               description=f"{created} notification(s) created")
    db.commit()
    return NotifyResult(notifications_created=created)


@router.get("/replenishment/recommendations", response_model=list[ReplenishmentRecommendation])
def recommendations(
    pantry_id: int | None = Query(None, gt=0),
    lookback_days: int = Query(14, ge=1, le=90),
    cover_days: int = Query(7, ge=1, le=60),
    db: Session = Depends(get_db),
    user: User = Depends(managers),
):
    if pantry_id is not None:
        ps.ensure_can_manage_pantry(db, user, pantry_id)
    recommendations = alert_service.replenishment_recommendations(
        db, pantry_id=pantry_id, lookback_days=lookback_days, cover_days=cover_days,
    )
    allowed = ps.managed_pantry_ids(db, user)
    return recommendations if allowed is None else [r for r in recommendations if r.pantry_id in allowed]
