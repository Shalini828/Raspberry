"""
Reservation expiry job: releases stock held by unpaid orders whose reservation timed out.

Two ways to run it:
  * Inside the API (default): main.py starts it on startup and stops it on shutdown
    when settings.RUN_RESERVATION_WORKER is true.
  * As its own process:  python -m app.workers.reservation_worker
    (then set RUN_RESERVATION_WORKER=false for the API).
"""
import logging

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.schedulers.base import BaseScheduler
from apscheduler.schedulers.blocking import BlockingScheduler

from app.core.config import settings
from app.database.connection import SessionLocal
from app.services.reservation_service import expire_reservations

logger = logging.getLogger(__name__)

JOB_ID = "reservation_expiry"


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


def start_background_worker() -> BackgroundScheduler:
    """Start the job on a background thread (used by the FastAPI lifespan)."""
    scheduler = BackgroundScheduler(timezone="UTC")
    _add_job(scheduler)
    scheduler.start()
    logger.info("Reservation expiry job started (every %ss).", settings.RESERVATION_EXPIRY_INTERVAL_SECONDS)
    return scheduler


def stop_background_worker(scheduler: BackgroundScheduler) -> None:
    """Stop the job; waits for a run in progress so no transaction is cut off."""
    if scheduler.running:
        scheduler.shutdown(wait=True)
        logger.info("Reservation expiry job stopped.")


def start_worker() -> None:
    """Run the job in the foreground as a standalone process."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
    scheduler = BlockingScheduler(timezone="UTC")
    _add_job(scheduler)
    logger.info("Reservation expiry worker started.")
    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        logger.info("Reservation expiry worker stopped.")


if __name__ == "__main__":
    start_worker()
