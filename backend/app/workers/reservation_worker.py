"""
Background jobs:
  * Reservation expiry (every RESERVATION_EXPIRY_INTERVAL_SECONDS): releases stock held by
    unpaid orders whose reservation timed out.
  * Stock alert check (every ALERT_CHECK_INTERVAL_MINUTES; 0 = off): turns low-stock,
    out-of-stock, near-expiry and expired-stock alerts into in-app notifications for admins
    and the managers of that pantry (see alert_service.notify_stock_alerts).

Two ways to run them:
  * Inside the API (default): main.py starts them on startup and stops them on shutdown
    when settings.RUN_RESERVATION_WORKER is true.
  * As their own process:  python -m app.workers.reservation_worker
    (then set RUN_RESERVATION_WORKER=false for the API).

Both are safe with several API processes: reservation expiry uses SKIP LOCKED, and only one
process at a time runs the alert check (a Postgres advisory lock); the others skip that run.
"""
import logging

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.schedulers.base import BaseScheduler
from apscheduler.schedulers.blocking import BlockingScheduler
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.connection import SessionLocal
from app.services.alert_service import notify_stock_alerts
from app.services.reservation_service import expire_reservations

logger = logging.getLogger(__name__)

JOB_ID = "reservation_expiry"
ALERT_JOB_ID = "stock_alert_check"
ALERT_CHECK_LOCK_KEY = 7_204_311   # any constant; shared by every process running the check


def run_reservation_expiry() -> int:
    """Run reservation expiry once, using its own database session."""
    db = SessionLocal()
    try:
        expired_count = expire_reservations(db)
        if expired_count > 0:
            logger.info("Expired %s reservation(s).", expired_count)
        return expired_count
    except Exception:
        logger.exception("Reservation expiry job failed.")
        return 0
    finally:
        db.close()


def check_stock_alerts(db: Session) -> int | None:
    """
    One alert check in the caller's session; commits. Returns the number of notifications
    created, or None when another process is already running the check.
    """
    if db.get_bind().dialect.name == "postgresql":
        got_lock = db.scalar(text("SELECT pg_try_advisory_xact_lock(:key)"), {"key": ALERT_CHECK_LOCK_KEY})
        if not got_lock:
            db.rollback()
            return None
    created = notify_stock_alerts(db)
    db.commit()   # also releases the advisory lock
    return created


def run_stock_alert_check() -> int:
    """Run the stock alert check once, using its own database session."""
    db = SessionLocal()
    try:
        created = check_stock_alerts(db)
        if created:
            logger.info("Stock alert check: %s notification(s) created.", created)
        return created or 0
    except Exception:
        db.rollback()
        logger.exception("Stock alert check failed.")
        return 0
    finally:
        db.close()


def _add_job(scheduler: BaseScheduler) -> None:
    scheduler.add_job(
        run_reservation_expiry,
        trigger="interval",
        seconds=settings.RESERVATION_EXPIRY_INTERVAL_SECONDS,
        id=JOB_ID,
        max_instances=1,
        coalesce=True,
        replace_existing=True,
    )
    if settings.ALERT_CHECK_INTERVAL_MINUTES > 0:
        scheduler.add_job(
            run_stock_alert_check,
            trigger="interval",
            minutes=settings.ALERT_CHECK_INTERVAL_MINUTES,
            id=ALERT_JOB_ID,
            max_instances=1,
            coalesce=True,
            replace_existing=True,
        )


def _describe() -> str:
    alerts = (f"stock alerts every {settings.ALERT_CHECK_INTERVAL_MINUTES} min"
              if settings.ALERT_CHECK_INTERVAL_MINUTES > 0 else "stock alerts off")
    return f"reservation expiry every {settings.RESERVATION_EXPIRY_INTERVAL_SECONDS}s, {alerts}"


def start_background_worker() -> BackgroundScheduler:
    """Start the jobs on a background thread (used by the FastAPI lifespan)."""
    scheduler = BackgroundScheduler(timezone="UTC")
    _add_job(scheduler)
    scheduler.start()
    logger.info("Background jobs started (%s).", _describe())
    return scheduler


def stop_background_worker(scheduler: BackgroundScheduler) -> None:
    """Stop the jobs; waits for a run in progress so no transaction is cut off."""
    if scheduler.running:
        scheduler.shutdown(wait=True)
        logger.info("Background jobs stopped.")


def start_worker() -> None:
    """Run the jobs in the foreground as a standalone process."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
    scheduler = BlockingScheduler(timezone="UTC")
    _add_job(scheduler)
    logger.info("Background worker started (%s).", _describe())
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        logger.info("Background worker stopped.")


if __name__ == "__main__":
    start_worker()
