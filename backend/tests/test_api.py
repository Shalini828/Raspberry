
import pytest

from decimal import Decimal
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.database.connection import engine, get_db
from app.core.security import create_access_token
from app.models.user import User
from app.models.student import Student
from app.models.university import University
from app.models.pantry import Pantry
from app.models.product import Product
from app.models.inventory import Inventory
from app.services.order_service import create_order
import hashlib
import hmac
import json

from app.core.config import settings
from app.models.payment import Payment
from datetime import datetime, timedelta, timezone
from app.models.payment_webhook_event import PaymentWebhookEvent
@pytest.fixture
def db():
    with engine.connect() as connection:
        transaction = connection.begin()

        session = Session(
            bind=connection,
            join_transaction_mode="create_savepoint",
        )

        try:
            yield session
        finally:
            session.close()
            transaction.rollback()

@pytest.fixture
def client(db):
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


@pytest.fixture
def payment_api_data(db):
    unique_id = uuid4().hex

    university = University(
        name=f"API Test University {unique_id}"
    )

    db.add(university)
    db.flush()

    # Create two students for ownership testing.
    user_one = User(
        name="Payment Test Student",
        email=f"payment1-{unique_id}@example.com",
        password_hash="test-password",
        role="student",
    )

    user_two = User(
        name="Another Test Student",
        email=f"payment2-{unique_id}@example.com",
        password_hash="test-password",
        role="student",
    )

    db.add_all([user_one, user_two])
    db.flush()

    student_one = Student(
        user_id=user_one.user_id,
        university_id=university.university_id,
        enrollment_number=f"PAY1-{unique_id}",
        verification_status="verified",
    )

    student_two = Student(
        user_id=user_two.user_id,
        university_id=university.university_id,
        enrollment_number=f"PAY2-{unique_id}",
        verification_status="verified",
    )

    pantry = Pantry(
        university_id=university.university_id,
        name="Payment Test Pantry",
        qr_token=f"payment-qr-{unique_id}",
        is_active=True,
    )

    product = Product(
        name="Payment Test Product",
        category="Test",
        is_active=True,
    )

    db.add_all([student_one, student_two, pantry, product])
    db.flush()

    inventory = Inventory(
        pantry_id=pantry.pantry_id,
        product_id=product.product_id,
        selling_price=Decimal("25.00"),
        available_quantity=10,
        reserved_quantity=0,
        reorder_level=2,
    )

    db.add(inventory)
    db.flush()

    # Create an order belonging to the first student.
    order = create_order(
        db=db,
        student_id=student_one.student_id,
        pantry_id=pantry.pantry_id,
        items=[
            type(
                "OrderItemInput",
                (),
                {
                    "product_id": product.product_id,
                    "quantity": 2,
                },
            )()
        ],
    )

    token_one, _ = create_access_token(
        user_one.user_id,
        user_one.role,
    )

    token_two, _ = create_access_token(
        user_two.user_id,
        user_two.role,
    )

    return {
        "student": student_one,
        "order": order,
        "token_one": token_one,
        "token_two": token_two,
    }


def test_payment_api_requires_authentication(client, payment_api_data):
    order = payment_api_data["order"]

    response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
    )

    assert response.status_code == 401


def test_student_cannot_pay_for_another_students_order(
    client,
    payment_api_data,
):
    order = payment_api_data["order"]

    # Authenticate as student two, but use student one's order.
    headers = {
        "Authorization": f"Bearer {payment_api_data['token_two']}"
    }

    response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Order not found"


def test_student_can_pay_for_own_order(client, payment_api_data):
    order = payment_api_data["order"]

    headers = {
        "Authorization": f"Bearer {payment_api_data['token_one']}"
    }

    response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert response.status_code == 201

    result = response.json()

    assert result["order_id"] == order.order_id
    assert result["amount"] == 50.0
    assert result["payment_method"] == "upi"
    assert result["status"] == "pending"
    assert result["transaction_id"].startswith("SIM-")

    # Order must remain pending until webhook confirmation.
    assert order.status == "pending"

def test_payment_webhook_rejects_invalid_signature(client):
    payload = {
        "event_id": "evt_invalid_001",
        "event_type": "payment.succeeded",
        "payment_id": 1,
        "transaction_id": "SIM-INVALID",
        "amount": "50.00",
    }

    response = client.post(
        "/api/v1/payments/webhook",
        json=payload,
        headers={
            "X-Webhook-Signature": "sha256=invalid_signature"
        },
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid webhook signature"


def generate_webhook_signature(payload: dict) -> str:
    raw_body = json.dumps(
        payload,
        separators=(",", ":"),
    ).encode("utf-8")

    secret = settings.PAYMENT_WEBHOOK_SECRET

    digest = hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()

    return f"sha256={digest}"


def test_successful_payment_webhook(client, db, payment_api_data):
    order = payment_api_data["order"]

    # Initiate payment as the order owner.
    headers = {
        "Authorization": f"Bearer {payment_api_data['token_one']}"
    }

    payment_response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert payment_response.status_code == 201

    payment_data = payment_response.json()

    payload = {
        "event_id": f"evt_{uuid4().hex}",
        "event_type": "payment.succeeded",
        "payment_id": payment_data["payment_id"],
        "transaction_id": payment_data["transaction_id"],
        "amount": "50.00",
    }

    signature = generate_webhook_signature(payload)

    webhook_response = client.post(
        "/api/v1/payments/webhook",
        content=json.dumps(
            payload,
            separators=(",", ":"),
        ).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Webhook-Signature": signature,
        },
    )

    assert webhook_response.status_code == 200
    assert webhook_response.json()["status"] == "processed"

    db.refresh(order)

    payment = db.get(Payment, payment_data["payment_id"])
    db.refresh(payment)

    assert payment.status == "success"
    assert order.status == "confirmed"


def test_duplicate_payment_webhook_is_not_processed_twice(
    client,
    payment_api_data,
):
    order = payment_api_data["order"]

    headers = {
        "Authorization": f"Bearer {payment_api_data['token_one']}"
    }

    payment_response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert payment_response.status_code == 201

    payment_data = payment_response.json()

    payload = {
        "event_id": f"evt_{uuid4().hex}",
        "event_type": "payment.succeeded",
        "payment_id": payment_data["payment_id"],
        "transaction_id": payment_data["transaction_id"],
        "amount": "50.00",
    }

    signature = generate_webhook_signature(payload)

    request_data = {
        "content": json.dumps(
            payload,
            separators=(",", ":"),
        ).encode("utf-8"),
        "headers": {
            "Content-Type": "application/json",
            "X-Webhook-Signature": signature,
        },
    }

    first_response = client.post(
        "/api/v1/payments/webhook",
        **request_data,
    )

    second_response = client.post(
        "/api/v1/payments/webhook",
        **request_data,
    )

    assert first_response.status_code == 200
    assert first_response.json()["status"] == "processed"

    assert second_response.status_code == 200
    assert second_response.json()["status"] == "duplicate"


def test_failed_payment_webhook_keeps_order_pending(
    client,
    db,
    payment_api_data,
):
    order = payment_api_data["order"]

    headers = {
        "Authorization": f"Bearer {payment_api_data['token_one']}"
    }

    payment_response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert payment_response.status_code == 201

    payment_data = payment_response.json()

    payload = {
        "event_id": f"evt_{uuid4().hex}",
        "event_type": "payment.failed",
        "payment_id": payment_data["payment_id"],
        "transaction_id": payment_data["transaction_id"],
        "amount": "50.00",
    }

    signature = generate_webhook_signature(payload)

    response = client.post(
        "/api/v1/payments/webhook",
        content=json.dumps(
            payload,
            separators=(",", ":"),
        ).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Webhook-Signature": signature,
        },
    )

    assert response.status_code == 200

    payment = db.get(Payment, payment_data["payment_id"])
    db.refresh(payment)
    db.refresh(order)

    assert payment.status == "failed"
    assert payment.failure_reason == "Payment failed at gateway"
    assert order.status == "pending"


def test_expired_order_cannot_be_confirmed_by_webhook(
    client,
    db,
    payment_api_data,
):
    order = payment_api_data["order"]

    headers = {
        "Authorization": f"Bearer {payment_api_data['token_one']}"
    }

    # Initiate a pending payment.
    payment_response = client.post(
        "/api/v1/payments/",
        json={
            "order_id": order.order_id,
            "payment_method": "upi",
        },
        headers=headers,
    )

    assert payment_response.status_code == 201

    payment_data = payment_response.json()

    # Simulate reservation expiry.
    order.reservation_expires_at = (
        datetime.now(timezone.utc) - timedelta(minutes=1)
    )
    order.status = "expired"
    db.commit()

    payload = {
        "event_id": f"evt_{uuid4().hex}",
        "event_type": "payment.succeeded",
        "payment_id": payment_data["payment_id"],
        "transaction_id": payment_data["transaction_id"],
        "amount": "50.00",
    }

    signature = generate_webhook_signature(payload)

    response = client.post(
        "/api/v1/payments/webhook",
        content=json.dumps(
            payload,
            separators=(",", ":"),
        ).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Webhook-Signature": signature,
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Order is not pending"

    payment = db.get(Payment, payment_data["payment_id"])
    db.refresh(payment)
    db.refresh(order)

    assert payment.status == "pending"
    assert order.status == "expired"

    # Rejected events must not be recorded as processed.
    event = db.query(PaymentWebhookEvent).filter_by(
        event_id=payload["event_id"]
    ).first()

    assert event is None
