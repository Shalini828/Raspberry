"""
Scheduled stock alerts: who is notified, and that nobody is spammed.

The background scheduler runs the check every ALERT_CHECK_INTERVAL_MINUTES. Admins hear about
every pantry; a pantry manager only about the pantries they are assigned to. The same problem
is not notified again while it is unread, or for ALERT_RENOTIFY_HOURS after it was sent.

Needs the Postgres database from .env. Every test runs inside a transaction that is
rolled back, so nothing is left behind.

Run:  cd backend && pytest tests/test_stock_alerts.py -v
"""
from datetime import timedelta

import test_pickup_receipts as pickup
from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import select, update
from test_pickup_receipts import API, _user, api_as

from app.core.config import settings
from app.models.notification import Notification
from app.models.pantry_assignment import PantryAssignment
from app.services.alert_service import notify_stock_alerts
from app.services.inventory_service import utcnow
from app.workers import reservation_worker as worker

# A university with "Hostel Pantry" (noodles 10, juice 5 in stock) and "Library Pantry" (empty).
# shop.manager is assigned to both pantries.
db = pickup.db
shop = pickup.shop


def _setup(db, shop):
    """5 juice left with a reorder level of 10: one low-stock alert at the Hostel Pantry."""
    shop.inv_juice.reorder_level = 10
    db.flush()


def _juice_alerts(db, shop, user, notification_type="low_stock"):
    return db.scalars(select(Notification).where(
        Notification.user_id == user.user_id,
        Notification.notification_type == notification_type,
        Notification.related_entity_type == "inventory",
        Notification.related_entity_id == shop.inv_juice.inventory_id,
    )).all()


def _library_manager(db, shop):
    manager = _user(db, shop.uid, "Lata Manager", "pantry_manager")
    db.add(PantryAssignment(user_id=manager.user_id, pantry_id=shop.library.pantry_id))
    db.flush()
    return manager


# ---------- Who is notified ----------

def test_admin_and_the_pantrys_manager_are_notified(db, shop):
    _setup(db, shop)
    notify_stock_alerts(db)
    db.flush()

    for person in (shop.admin, shop.manager):
        [alert] = _juice_alerts(db, shop, person)
        assert alert.title.startswith("Low stock: Juice")
        assert "Hostel Pantry" in alert.message


def test_a_manager_of_another_pantry_hears_nothing_about_it(db, shop):
    _setup(db, shop)
    other = _library_manager(db, shop)
    notify_stock_alerts(db)
    db.flush()

    # The Library Pantry has no stock problems, so this manager gets nothing at all.
    assert db.scalars(select(Notification).where(Notification.user_id == other.user_id)).all() == []


def test_attendants_and_inactive_managers_are_not_notified(db, shop):
    _setup(db, shop)
    db.add(PantryAssignment(user_id=shop.attendant.user_id, pantry_id=shop.pantry.pantry_id))
    gone = _user(db, shop.uid, "Gopal Manager", "pantry_manager")
    gone.is_active = False
    db.add(PantryAssignment(user_id=gone.user_id, pantry_id=shop.pantry.pantry_id))
    db.flush()

    notify_stock_alerts(db)
    db.flush()

    assert _juice_alerts(db, shop, shop.attendant) == []
    assert _juice_alerts(db, shop, gone) == []


# ---------- No spam ----------

def test_running_the_check_again_creates_nothing_new(db, shop):
    _setup(db, shop)
    first = notify_stock_alerts(db)
    db.flush()
    assert first > 0
    assert notify_stock_alerts(db) == 0


def test_a_read_alert_is_not_resent_within_the_renotify_window(db, shop):
    _setup(db, shop)
    notify_stock_alerts(db)
    db.flush()
    db.execute(update(Notification).where(Notification.user_id == shop.admin.user_id)
               .values(is_read=True, read_at=utcnow()))

    notify_stock_alerts(db)
    db.flush()
    assert len(_juice_alerts(db, shop, shop.admin)) == 1


def test_a_problem_still_there_after_the_window_is_sent_again_once_read(db, shop):
    _setup(db, shop)
    notify_stock_alerts(db)
    db.flush()
    old = utcnow() - timedelta(hours=settings.ALERT_RENOTIFY_HOURS + 1)
    db.execute(update(Notification).where(Notification.user_id == shop.admin.user_id)
               .values(is_read=True, read_at=old, created_at=old))

    notify_stock_alerts(db)
    db.flush()
    alerts = _juice_alerts(db, shop, shop.admin)
    assert len(alerts) == 2
    assert sum(not a.is_read for a in alerts) == 1


def test_an_unread_old_alert_is_not_duplicated(db, shop):
    _setup(db, shop)
    notify_stock_alerts(db)
    db.flush()
    old = utcnow() - timedelta(hours=settings.ALERT_RENOTIFY_HOURS + 1)
    db.execute(update(Notification).where(Notification.user_id == shop.admin.user_id)
               .values(created_at=old))

    notify_stock_alerts(db)
    db.flush()
    assert len(_juice_alerts(db, shop, shop.admin)) == 1


def test_out_of_stock_items_are_notified_too(db, shop):
    _setup(db, shop)
    shop.inv_noodles.available_quantity = 0
    db.flush()
    notify_stock_alerts(db)
    db.flush()

    out = db.scalars(select(Notification).where(
        Notification.user_id == shop.manager.user_id,
        Notification.notification_type == "out_of_stock",
        Notification.related_entity_id == shop.inv_noodles.inventory_id,
    )).all()
    assert len(out) == 1


# ---------- The scheduled job ----------

def test_the_scheduled_check_creates_and_commits_notifications(db, shop):
    _setup(db, shop)
    created = worker.check_stock_alerts(db)
    assert created and created > 0
    assert len(_juice_alerts(db, shop, shop.manager)) == 1
    assert worker.check_stock_alerts(db) == 0


def test_the_scheduler_runs_the_alert_check_on_its_interval(monkeypatch):
    monkeypatch.setattr(settings, "ALERT_CHECK_INTERVAL_MINUTES", 30)
    scheduler = BackgroundScheduler(timezone="UTC")
    worker._add_job(scheduler)
    job = scheduler.get_job(worker.ALERT_JOB_ID)
    assert job is not None and job.func is worker.run_stock_alert_check
    assert job.trigger.interval == timedelta(minutes=30)
    assert scheduler.get_job(worker.JOB_ID) is not None


def test_an_interval_of_zero_turns_the_alert_check_off(monkeypatch):
    monkeypatch.setattr(settings, "ALERT_CHECK_INTERVAL_MINUTES", 0)
    scheduler = BackgroundScheduler(timezone="UTC")
    worker._add_job(scheduler)
    assert scheduler.get_job(worker.ALERT_JOB_ID) is None
    assert scheduler.get_job(worker.JOB_ID) is not None


def test_only_admins_can_notify_every_pantry_at_once(db, shop):
    _setup(db, shop)
    with api_as(db, shop.manager) as client:
        assert client.post(f"{API}/admin/alerts/notify").status_code == 403
    with api_as(db, shop.admin) as client:
        res = client.post(f"{API}/admin/alerts/notify")
    assert res.status_code == 200 and res.json()["notifications_created"] > 0


# ---------- "Notify staff" for one pantry ----------

def test_a_manager_can_notify_staff_of_their_own_pantry(db, shop):
    _setup(db, shop)
    with api_as(db, shop.manager) as client:
        res = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.pantry.pantry_id})
    assert res.status_code == 200 and res.json()["notifications_created"] > 0
    assert len(_juice_alerts(db, shop, shop.admin)) == 1
    assert len(_juice_alerts(db, shop, shop.manager)) == 1


def test_a_manager_cannot_notify_another_pantrys_staff(db, shop):
    _setup(db, shop)
    lata = _library_manager(db, shop)
    with api_as(db, lata) as client:
        res = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.pantry.pantry_id})
    assert res.status_code == 403
    assert _juice_alerts(db, shop, shop.admin) == []


def test_notifying_one_pantry_leaves_the_others_alone(db, shop):
    _setup(db, shop)
    with api_as(db, shop.admin) as client:
        res = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.library.pantry_id})
    assert res.status_code == 200 and res.json()["notifications_created"] == 0
    assert _juice_alerts(db, shop, shop.admin) == []


def test_notify_staff_twice_does_not_duplicate(db, shop):
    _setup(db, shop)
    with api_as(db, shop.manager) as client:
        first = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.pantry.pantry_id})
        second = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.pantry.pantry_id})
    assert first.json()["notifications_created"] > 0
    assert second.json()["notifications_created"] == 0


def test_attendants_cannot_notify_staff(db, shop):
    _setup(db, shop)
    with api_as(db, shop.attendant) as client:
        res = client.post(f"{API}/admin/alerts/notify", params={"pantry_id": shop.pantry.pantry_id})
    assert res.status_code == 403


def test_notify_staff_for_an_unknown_pantry_is_404(db, shop):
    with api_as(db, shop.admin) as client:
        assert client.post(f"{API}/admin/alerts/notify", params={"pantry_id": 999_999_999}).status_code == 404
