"""
Backend 2 tests: pantries, catalogue, inventory, alerts, offers & bundles.
Needs the Postgres database from .env. Every test runs inside a transaction
that is rolled back, so nothing is left behind.

Run:  cd backend && pytest tests/test_backend2.py -v
"""
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.connection import engine, get_db
from app.main import app
from app.models.inventory import Inventory
from app.models.inventory_batch import InventoryBatch
from app.models.inventory_transaction import InventoryTransaction
from app.models.offer import Offer
from app.models.pantry import Pantry
from app.models.product import Product
from app.models.product_bundle import ProductBundle
from app.models.product_bundle_item import ProductBundleItem
from app.models.student import Student
from app.models.university import University
from app.models.user import User
from app.services import alert_service
from app.services import inventory_service as inv
from app.services import offer_service
from app.services import pantry_service as ps


@pytest.fixture
def db():
    with engine.connect() as connection:
        transaction = connection.begin()
        session = Session(bind=connection, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()


@pytest.fixture
def data(db):
    uid = uuid4().hex[:8].upper()
    university = University(name=f"B2 Test University {uid}")
    admin = User(name="Test Admin", email=f"admin-{uid.lower()}@example.com", password_hash="x", role="admin")
    db.add_all([university, admin])
    db.flush()

    pantry = Pantry(university_id=university.university_id, code=f"T-{uid}", name="Test Pantry",
                    qr_token=f"tok-{uid}", is_active=True)
    noodles = Product(name=f"Noodles {uid}", category="Instant noodles", is_active=True)
    drink = Product(name=f"Energy Drink {uid}", category="Beverages", is_active=True)
    db.add_all([pantry, noodles, drink])
    db.flush()

    inv_noodles = Inventory(pantry_id=pantry.pantry_id, product_id=noodles.product_id,
                            selling_price=Decimal("14.00"), available_quantity=0, reserved_quantity=0,
                            reorder_level=5)
    inv_drink = Inventory(pantry_id=pantry.pantry_id, product_id=drink.product_id,
                          selling_price=Decimal("20.00"), available_quantity=0, reserved_quantity=0,
                          reorder_level=5)
    db.add_all([inv_noodles, inv_drink])
    db.commit()
    return SimpleNamespace(uid=uid, university=university, admin=admin, pantry=pantry,
                           noodles=noodles, drink=drink, inv_noodles=inv_noodles, inv_drink=inv_drink)


def _row(db, inventory_id):
    now = inv.utcnow()
    q = inv.overview_query(now)
    return inv.to_inventory_row(db.execute(q.stmt.where(Inventory.inventory_id == inventory_id)).one(), now)


def _batch_total(db, inventory_id):
    return db.scalar(select(func.coalesce(func.sum(InventoryBatch.quantity), 0))
                     .where(InventoryBatch.inventory_id == inventory_id))


# ---------- Pantries ----------

def test_opening_hours_wrap_past_midnight():
    pantry = Pantry(is_active=True, opening_time=time(7, 0), closing_time=time(2, 30))
    ist = ZoneInfo("Asia/Kolkata")
    assert ps.is_pantry_open(pantry, datetime(2026, 12, 4, 1, 0, tzinfo=ist))
    assert ps.is_pantry_open(pantry, datetime(2026, 12, 4, 23, 0, tzinfo=ist))
    assert not ps.is_pantry_open(pantry, datetime(2026, 12, 4, 3, 0, tzinfo=ist))
    pantry.is_active = False
    assert not ps.is_pantry_open(pantry, datetime(2026, 12, 4, 12, 0, tzinfo=ist))


def test_scan_accepts_code_token_and_qr_payload(db, data):
    assert ps.find_pantry_by_scan(db, data.pantry.code.lower()).pantry_id == data.pantry.pantry_id
    assert ps.find_pantry_by_scan(db, ps.qr_payload(data.pantry)).pantry_id == data.pantry.pantry_id
    assert ps.find_pantry_by_scan(db, data.pantry.qr_token).pantry_id == data.pantry.pantry_id
    assert ps.find_pantry_by_scan(db, "NO-SUCH-PANTRY") is None


def test_scan_endpoint_for_verified_student(db, data):
    user = User(name="Student", email=f"stu-{data.uid.lower()}@example.com", password_hash="x", role="student")
    db.add(user)
    db.flush()
    db.add(Student(user_id=user.user_id, university_id=data.university.university_id,
                   enrollment_number=f"R-{data.uid}", verification_status="verified",
                   verification_valid_until=datetime.now(timezone.utc) + timedelta(days=30)))
    db.commit()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        client = TestClient(app)
        ok = client.post("/api/v1/pantries/scan", json={"code": data.pantry.code.lower()})
        assert ok.status_code == 200, ok.text
        assert ok.json()["pantry"]["pantry_id"] == data.pantry.pantry_id
        assert "qr_token" not in ok.json()["pantry"]          # students never see the token

        missing = client.post("/api/v1/pantries/scan", json={"code": "NOPE-0000"})
        assert missing.status_code == 404

        data.pantry.is_active = False
        db.commit()
        closed = client.post("/api/v1/pantries/scan", json={"code": data.pantry.code})
        assert closed.status_code == 409
    finally:
        app.dependency_overrides.clear()


# ---------- Inventory ----------

def test_stock_in_creates_batch_and_ledger_entry(db, data):
    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    inv.stock_in(db, inventory, quantity=12, expiry_date=date.today() + timedelta(days=30),
                 user_id=data.admin.user_id, reference="INV-1")
    db.commit()

    row = _row(db, data.inv_noodles.inventory_id)
    assert row.available_quantity == 12
    assert row.sellable_quantity == 12
    assert row.next_expiry is not None
    assert _batch_total(db, data.inv_noodles.inventory_id) == 12
    tx = db.scalar(select(InventoryTransaction).where(
        InventoryTransaction.inventory_id == data.inv_noodles.inventory_id))
    assert (tx.transaction_type, tx.quantity_change) == ("stock_in", 12)


def test_cannot_stock_in_expired_goods(db, data):
    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    with pytest.raises(HTTPException) as err:
        inv.stock_in(db, inventory, quantity=5, expiry_date=date.today() - timedelta(days=2), user_id=None)
    assert err.value.status_code == 422


def test_expired_units_are_not_sellable_and_can_be_written_off(db, data):
    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    inv.stock_in(db, inventory, quantity=10, expiry_date=date.today() + timedelta(days=30), user_id=None)
    # 3 units from an old delivery that expired yesterday
    db.add(InventoryBatch(inventory_id=inventory.inventory_id, quantity=3,
                          expiry_date=datetime.now(timezone.utc) - timedelta(days=1)))
    inventory.available_quantity += 3
    db.commit()

    row = _row(db, data.inv_noodles.inventory_id)
    assert (row.available_quantity, row.expired_quantity, row.sellable_quantity) == (13, 3, 10)

    alerts = alert_service.get_alerts(db, pantry_id=data.pantry.pantry_id)
    assert data.inv_noodles.inventory_id in {a.inventory_id for a in alerts.expired}

    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    written_off, still_reserved = inv.write_off_expired(db, inventory, user_id=data.admin.user_id)
    db.commit()
    assert (written_off, still_reserved) == (3, 0)
    row = _row(db, data.inv_noodles.inventory_id)
    assert (row.available_quantity, row.expired_quantity, row.sellable_quantity) == (10, 0, 10)


def test_adjustment_cannot_remove_reserved_stock(db, data):
    inventory = inv.lock_inventory(db, data.inv_drink.inventory_id)
    inv.stock_in(db, inventory, quantity=5, expiry_date=None, user_id=None)
    inventory.available_quantity -= 2     # an order reserved 2
    inventory.reserved_quantity += 2
    db.commit()

    inventory = inv.lock_inventory(db, data.inv_drink.inventory_id)
    with pytest.raises(HTTPException) as err:
        inv.adjust_stock(db, inventory, change=-4, reason="damage", user_id=None, notes="dropped crate")
    assert err.value.status_code == 409

    inv.adjust_stock(db, inventory, change=-3, reason="damage", user_id=None, notes="dropped crate")
    db.commit()
    assert _row(db, data.inv_drink.inventory_id).available_quantity == 0
    assert _batch_total(db, data.inv_drink.inventory_id) == 2     # the 2 reserved units are still on the shelf


def test_reconcile_records_difference_and_realigns_batches(db, data):
    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    inv.stock_in(db, inventory, quantity=10, expiry_date=None, user_id=None)
    inventory.available_quantity -= 2
    inventory.reserved_quantity += 2
    db.commit()

    inventory = inv.lock_inventory(db, data.inv_noodles.inventory_id)
    expected, difference = inv.reconcile_stock(db, inventory, counted=7, user_id=data.admin.user_id, notes=None)
    db.commit()

    assert (expected, difference) == (10, -3)
    assert _row(db, data.inv_noodles.inventory_id).available_quantity == 5
    assert _batch_total(db, data.inv_noodles.inventory_id) == 7
    alerts = alert_service.get_alerts(db, pantry_id=data.pantry.pantry_id)
    assert [d.quantity_change for d in alerts.discrepancies] == [-3]


def test_low_stock_shows_in_alerts_and_recommendations(db, data):
    inventory = inv.lock_inventory(db, data.inv_drink.inventory_id)
    inv.stock_in(db, inventory, quantity=3, expiry_date=None, user_id=None)   # reorder level is 5
    db.commit()

    alerts = alert_service.get_alerts(db, pantry_id=data.pantry.pantry_id)
    assert data.inv_drink.inventory_id in {a.inventory_id for a in alerts.low_stock}
    assert data.inv_noodles.inventory_id in {a.inventory_id for a in alerts.out_of_stock}

    recs = {r.inventory_id: r for r in alert_service.replenishment_recommendations(db, pantry_id=data.pantry.pantry_id)}
    assert recs[data.inv_drink.inventory_id].suggested_quantity == 7    # target 10 (2 x reorder level) - 3


# ---------- Offers & bundles ----------

def test_bundle_availability_follows_inventory(db, data):
    for inventory_id, qty in ((data.inv_noodles.inventory_id, 9), (data.inv_drink.inventory_id, 4)):
        inv.stock_in(db, inv.lock_inventory(db, inventory_id), quantity=qty, expiry_date=None, user_id=None)
    bundle = ProductBundle(name=f"Midnight {data.uid}", bundle_price=Decimal("39.00"), is_active=True, items=[
        ProductBundleItem(product_id=data.noodles.product_id, quantity=2),
        ProductBundleItem(product_id=data.drink.product_id, quantity=1),
    ])
    db.add(bundle)
    db.commit()

    found = {b.bundle_id: b for b in offer_service.bundles_for_pantry(db, data.pantry)}[bundle.bundle_id]
    assert found.available_quantity == 4          # min(9 // 2, 4 // 1)
    assert found.regular_price == Decimal("48.00")
    assert found.savings == Decimal("9.00")

    inv.adjust_stock(db, inv.lock_inventory(db, data.inv_drink.inventory_id),
                     change=-4, reason="damage", user_id=None, notes="all broken")
    db.commit()
    assert offer_service.bundle_available_quantity(db, bundle.bundle_id, data.pantry) == 0


def test_percentage_discount_respects_cap_and_minimum():
    offer = Offer(discount_type="percentage", discount_value=Decimal("20"), min_order_amount=Decimal("120"),
                  max_discount_amount=Decimal("40"), product_id=None)
    assert offer_service.compute_discount(offer, Decimal("300.00"), {}) == Decimal("40.00")
    assert offer_service.compute_discount(offer, Decimal("150.00"), {}) == Decimal("30.00")
    assert offer_service.compute_discount(offer, Decimal("100.00"), {}) == Decimal("0.00")


def test_validate_promo_uses_server_prices(db, data):
    now = datetime.now(timezone.utc)
    db.add(Offer(name="Hostel 15", code=f"H{data.uid}", discount_type="fixed", discount_value=Decimal("15"),
                 min_order_amount=Decimal("99"), student_exclusive=False, is_active=True,
                 start_at=now - timedelta(days=1), end_at=now + timedelta(days=1)))
    db.commit()
    item = SimpleNamespace(product_id=data.noodles.product_id, quantity=8)    # 8 x 14 = 112

    ok = offer_service.validate_promo(db, user=data.admin, pantry=data.pantry, code=f"h{data.uid}", items=[item])
    assert ok.valid and ok.subtotal == Decimal("112.00") and ok.discount_amount == Decimal("15.00")

    item.quantity = 5                                                         # 70 < 99 minimum
    short = offer_service.validate_promo(db, user=data.admin, pantry=data.pantry, code=f"H{data.uid}", items=[item])
    assert not short.valid and "29.00" in short.reason


# ---------- Attendant access ----------

def test_attendant_manages_stock_only_at_assigned_pantry(db, data, monkeypatch):
    other_pantry = Pantry(university_id=data.university.university_id, code=f"O-{data.uid}", name="Other",
                          qr_token=f"other-{data.uid}", is_active=True)
    attendant = User(name="Attendant", email=f"att-{data.uid.lower()}@example.com", password_hash="x", role="attendant")
    db.add_all([other_pantry, attendant])
    db.flush()
    other_inv = Inventory(pantry_id=other_pantry.pantry_id, product_id=data.noodles.product_id,
                          selling_price=Decimal("14.00"), available_quantity=0, reserved_quantity=0, reorder_level=5)
    db.add(other_inv)
    db.commit()

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: attendant
    try:
        client = TestClient(app)
        stock_in = {"quantity": 6, "expiry_date": str(date.today() + timedelta(days=20))}
        mine = f"/api/v1/admin/inventory/{data.inv_noodles.inventory_id}"

        # Not assigned anywhere yet: sees nothing, can change nothing
        assert client.get("/api/v1/admin/inventory").json()["total"] == 0
        assert client.post(f"{mine}/stock-in", json=stock_in).status_code == 403

        # Assigned to the test pantry only
        monkeypatch.setattr(ps, "attendant_pantry_ids", lambda _db, _user: {data.pantry.pantry_id})
        listed = client.get("/api/v1/admin/inventory").json()
        assert {row["pantry_id"] for row in listed["items"]} == {data.pantry.pantry_id}
        r = client.post(f"{mine}/stock-in", json=stock_in)
        assert r.status_code == 200 and r.json()["available_quantity"] == 6
        assert client.post(f"/api/v1/admin/inventory/{other_inv.inventory_id}/stock-in", json=stock_in).status_code == 403
        assert client.get(f"/api/v1/admin/alerts?pantry_id={other_pantry.pantry_id}").json()["out_of_stock"] == []
        # Prices and new stock lines stay with admins / pantry managers
        assert client.patch(mine, json={"selling_price": "1.00"}).status_code == 403
    finally:
        app.dependency_overrides.clear()
