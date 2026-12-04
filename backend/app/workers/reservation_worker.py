
import logging

from apscheduler.schedulers.blocking import BlockingScheduler

from app.database.connection import SessionLocal
from app.services.reservation_service import expire_reservations


logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)

logger = logging.getLogger(__name__)


def run_reservation_expiry():
    """Run reservation expiry using a dedicated database session."""

    db = SessionLocal()

    try:
        expired_count = expire_reservations(db)

        if expired_count > 0:
            logger.info(
                "Expired %s reservation(s).",
                expired_count,
            )

    except Exception:
        logger.exception("Reservation expiry job failed.")

    finally:
        db.close()


def start_worker():
    """Start the reservation expiry scheduler."""

    scheduler = BlockingScheduler()

    scheduler.add_job(
        run_reservation_expiry,
        trigger="interval",
        minutes=1,
        id="reservation_expiry",
        max_instances=1,
        coalesce=True,
    )

    logger.info("Reservation expiry worker started.")

    try:
        scheduler.start()
    except (KeyboardInterrupt, SystemExit):
        logger.info("Reservation expiry worker stopped.")


if __name__ == "__main__":
    start_worker()
