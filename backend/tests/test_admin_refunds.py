"""
Refunds that need an admin: listing them and retrying, plus the student cancel voiding its receipt.

A refund is "stuck" when a paid order was cancelled (status refund_pending) but the payment
was not returned: the refund attempt failed, or none was recorded. Admins retry it.

Needs the Postgres database from .env. Every test runs inside a transaction that is
rolled back, so nothing is left behind.

Run:  cd backend && pytest tests/test_admin_refunds.py -v
"""
import test_pickup_receipts as pickup
from sqlalchemy import select
from test_pickup_receipts import API, _fresh, _paid_order, _receipt, _user, api_as

from app.models.admin_university_assignment import AdminUniversityAssignment
from app.models.order import Order
from app.models.payment import Payment
from app.models.receipt import Receipt
from app.models.refund import Refund
from app.models.university import University
from app.services.refund_service import process_refund

db = pickup.db
shop = pickup.shop


def _admin_of(db, shop):
    db.add(AdminUniversityAssignment(admin_user_id=shop.admin.user_id, university_id=shop.university.university_id))
    db.flush()
    return shop.admin


def _payment(db, order):
    return db.scalar(select(Payment).where(Payment.order_id == order.order_id)
                     .execution_options(populate_existing=True))


def _refund(db, payment):
    return db.scalar(select(Refund).where(Refund.payment_id == payment.payment_id)
                     .execution_options(populate_existing=True))


def _stuck(db, shop, *, attempt_failed=True):
    """A paid order that was cancelled but whose refund failed (or was never attempted)."""
    order = _paid_order(db, shop, noodles=1, juice=0)
    order.status = "refund_pending"
    db.commit()
    if attempt_failed:
        process_refund(db, _payment(db, order).payment_id, simulate_success=False)
    return order


# ---------- Student cancel ----------

def test_a_student_cancel_voids_the_receipt_and_refunds(db, shop):
    order = _paid_order(db, shop)
    receipt = _receipt(db, order.order_id)
    with api_as(db, shop.student_user) as client:
        res = client.post(f"{API}/orders/{order.order_id}/cancel")
    assert res.status_code == 200, res.text
    assert _fresh(db, Receipt, receipt.receipt_id).redemption_status == "void"
    assert _payment(db, order).status == "refunded"
    assert _fresh(db, Order, order.order_id).status == "cancelled"


# ---------- Listing ----------

def test_a_failed_refund_is_listed_with_its_reason(db, shop):
    admin = _admin_of(db, shop)
    order = _stuck(db, shop)
    with api_as(db, admin) as client:
        res = client.get(f"{API}/admin/refunds")
    assert res.status_code == 200, res.text
    row = next(r for r in res.json() if r["order_id"] == order.order_id)
    assert row["refund_status"] == "failed"
    assert row["failure_reason"] == "Simulated refund failure"
    assert row["pantry_name"] == "Hostel Pantry"
    assert float(row["amount"]) == float(_payment(db, order).amount)


def test_an_order_with_no_refund_attempt_is_listed_too(db, shop):
    admin = _admin_of(db, shop)
    order = _stuck(db, shop, attempt_failed=False)
    with api_as(db, admin) as client:
        rows = client.get(f"{API}/admin/refunds").json()
    row = next(r for r in rows if r["order_id"] == order.order_id)
    assert row["refund_status"] is None and row["refund_id"] is None


def test_finished_orders_are_not_listed(db, shop):
    admin = _admin_of(db, shop)
    paid = _paid_order(db, shop, noodles=1, juice=0)
    with api_as(db, admin) as client:
        ids = {r["order_id"] for r in client.get(f"{API}/admin/refunds").json()}
    assert paid.order_id not in ids


# ---------- Retrying ----------

def test_retrying_refunds_the_payment_and_cancels_the_order(db, shop):
    admin = _admin_of(db, shop)
    order = _stuck(db, shop)
    with api_as(db, admin) as client:
        res = client.post(f"{API}/admin/refunds/{order.order_id}/retry")
        listed = {r["order_id"] for r in client.get(f"{API}/admin/refunds").json()}
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "success" and res.json()["transaction_id"]
    assert _payment(db, order).status == "refunded"
    assert _fresh(db, Order, order.order_id).status == "cancelled"
    assert order.order_id not in listed


def test_a_refund_is_never_paid_twice(db, shop):
    admin = _admin_of(db, shop)
    order = _stuck(db, shop)
    with api_as(db, admin) as client:
        first = client.post(f"{API}/admin/refunds/{order.order_id}/retry")
        second = client.post(f"{API}/admin/refunds/{order.order_id}/retry")
    assert first.status_code == 200
    assert second.status_code == 409
    assert db.scalars(select(Refund).where(Refund.payment_id == _payment(db, order).payment_id)).all().__len__() == 1


def test_a_failed_retry_keeps_the_order_waiting(db, shop):
    admin = _admin_of(db, shop)
    order = _stuck(db, shop, attempt_failed=False)
    with api_as(db, admin) as client:
        res = client.post(f"{API}/admin/refunds/{order.order_id}/retry", json={"simulate_success": False})
        rows = client.get(f"{API}/admin/refunds").json()
    assert res.status_code == 200 and res.json()["status"] == "failed"
    assert _payment(db, order).status == "success"
    assert next(r for r in rows if r["order_id"] == order.order_id)["refund_status"] == "failed"


def test_an_order_that_is_not_waiting_for_a_refund_cannot_be_retried(db, shop):
    admin = _admin_of(db, shop)
    paid = _paid_order(db, shop, noodles=1, juice=0)
    with api_as(db, admin) as client:
        assert client.post(f"{API}/admin/refunds/{paid.order_id}/retry").status_code == 409
        assert client.post(f"{API}/admin/refunds/999999999/retry").status_code == 404


# ---------- Who may ----------

def test_only_admins_see_and_retry_refunds(db, shop):
    _admin_of(db, shop)
    order = _stuck(db, shop)
    for user in (shop.manager, shop.attendant, shop.student_user):
        with api_as(db, user) as client:
            assert client.get(f"{API}/admin/refunds").status_code == 403
            assert client.post(f"{API}/admin/refunds/{order.order_id}/retry").status_code == 403


def test_an_admin_without_a_university_is_refused(db, shop):
    order = _stuck(db, shop)
    with api_as(db, shop.admin) as client:   # no admin_university_assignments row
        assert client.get(f"{API}/admin/refunds").status_code == 403
        assert client.post(f"{API}/admin/refunds/{order.order_id}/retry").status_code == 403


def test_another_campus_admin_cannot_see_or_retry(db, shop):
    order = _stuck(db, shop)
    other_uni = University(name=f"Other Campus {shop.uid}")
    db.add(other_uni)
    db.flush()
    outsider = _user(db, shop.uid, "Omar Admin", "admin")
    db.add(AdminUniversityAssignment(admin_user_id=outsider.user_id, university_id=other_uni.university_id))
    db.flush()
    with api_as(db, outsider) as client:
        assert order.order_id not in {r["order_id"] for r in client.get(f"{API}/admin/refunds").json()}
        assert client.post(f"{API}/admin/refunds/{order.order_id}/retry").status_code == 404
    assert _payment(db, order).status == "success"
