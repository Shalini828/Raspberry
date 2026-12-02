
import pytest

from sqlalchemy.orm import Session

from app.database.connection import engine
from decimal import Decimal
from uuid import uuid4

from app.models.user import User
from app.models.student import Student
from app.models.university import University
from app.models.pantry import Pantry
from app.models.product import Product
from app.models.inventory import Inventory
from sqlalchemy import select
from app.models.inventory_transaction import InventoryTransaction


@pytest.fixture
def db():
    """
    Create a test database session.

    All changes made during the test are rolled back
    after the test finishes.
    """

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

def test_database_session_is_available(db):
    assert db.is_active
    assert db.get_bind() is not None

@pytest.fixture
def order_test_data(db):
    unique_id = uuid4().hex

    university = University(
        name=f"Test University {unique_id}"
    )

    user = User(
        name="Test Student",
        email=f"student-{unique_id}@example.com",
        password_hash="test-password-hash",
        role="student",
    )

    db.add_all([university, user])
    db.flush()

    student = Student(
        user_id=user.user_id,
        university_id=university.university_id,
        enrollment_number=f"TEST-{unique_id}",
        verification_status="verified",
    )

    pantry = Pantry(
        university_id=university.university_id,
        name="Test Pantry",
        qr_token=f"test-qr-{unique_id}",
        is_active=True,
    )

    product = Product(
        name="Test Notebook",
        category="Stationery",
        is_active=True,
    )

    db.add_all([student, pantry, product])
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

    # Persist fixture records inside the outer test transaction.
    db.commit()

    return {
        "student": student,
        "pantry": pantry,
        "product": product,
        "inventory": inventory,
    }

def test_order_test_data_creation(order_test_data):
    assert order_test_data["student"].student_id is not None
    assert order_test_data["pantry"].pantry_id is not None
    assert order_test_data["product"].product_id is not None

    assert order_test_data["inventory"].available_quantity == 10
    assert order_test_data["inventory"].reserved_quantity == 0   

from app.services.order_service import create_order
def test_create_order_success(db, order_test_data):
    data = order_test_data

    order = create_order(
        db=db,
        student_id=data["student"].student_id,
        pantry_id=data["pantry"].pantry_id,
        items=[
            type(
                "OrderItemInput",
                (),
                {
                    "product_id": data["product"].product_id,
                    "quantity": 2,
                },
            )()
        ],
        
    )

    assert order.order_id is not None
    assert order.student_id == data["student"].student_id
    assert order.pantry_id == data["pantry"].pantry_id

    assert order.subtotal == Decimal("50.00")
    assert order.total_amount == Decimal("50.00")

    assert len(order.items) == 1
    assert order.items[0].quantity == 2
    assert order.items[0].unit_price == Decimal("25.00")
        # Verify inventory reservation
    assert data["inventory"].available_quantity == 8
    assert data["inventory"].reserved_quantity == 2

    # Verify reservation expiry
    assert order.reservation_expires_at is not None
    transactions = db.execute(
        select(InventoryTransaction).where(
            InventoryTransaction.reference == str(order.order_id)
        )
    ).scalars().all()

    assert len(transactions) == 1
    assert transactions[0].transaction_type == "reservation"
    assert transactions[0].quantity_change == -2


def test_create_order_insufficient_stock(db, order_test_data):
    data = order_test_data

    with pytest.raises(ValueError, match="Insufficient stock"):
        create_order(
            db=db,
            student_id=data["student"].student_id,
            pantry_id=data["pantry"].pantry_id,
            items=[
                type(
                    "OrderItemInput",
                    (),
                    {
                        "product_id": data["product"].product_id,
                        "quantity": 15,
                    },
                )()
            ],
        )

    # Refresh inventory after the transaction rollback.
    db.refresh(data["inventory"])

    # Stock must remain unchanged.
    assert data["inventory"].available_quantity == 10
    assert data["inventory"].reserved_quantity == 0


def test_duplicate_order_request(db, order_test_data):
    data = order_test_data
    key = f"test-{uuid4().hex}"

    items = [
        type(
            "OrderItemInput",
            (),
            {
                "product_id": data["product"].product_id,
                "quantity": 2,
            },
        )()
    ]

    first_order = create_order(
        db=db,
        student_id=data["student"].student_id,
        pantry_id=data["pantry"].pantry_id,
        items=items,
        idempotency_key=key,
    )

    second_order = create_order(
        db=db,
        student_id=data["student"].student_id,
        pantry_id=data["pantry"].pantry_id,
        items=items,
        idempotency_key=key,
    )

    assert first_order.order_id == second_order.order_id

    db.refresh(data["inventory"])

    assert data["inventory"].available_quantity == 8
    assert data["inventory"].reserved_quantity == 2


def test_create_order_with_inactive_pantry(db, order_test_data):
    data = order_test_data

    data["pantry"].is_active = False
    db.commit()

    with pytest.raises(ValueError, match="pantry is currently unavailable"):
        create_order(
            db=db,
            student_id=data["student"].student_id,
            pantry_id=data["pantry"].pantry_id,
            items=[
                type(
                    "OrderItemInput",
                    (),
                    {
                        "product_id": data["product"].product_id,
                        "quantity": 2,
                    },
                )()
            ],
        )

    db.refresh(data["inventory"])

    assert data["inventory"].available_quantity == 10
    assert data["inventory"].reserved_quantity == 0


def test_create_order_with_inactive_product(db, order_test_data):
    data = order_test_data

    data["product"].is_active = False
    db.commit()

    with pytest.raises(ValueError, match="Product .* is unavailable"):
        create_order(
            db=db,
            student_id=data["student"].student_id,
            pantry_id=data["pantry"].pantry_id,
            items=[
                type(
                    "OrderItemInput",
                    (),
                    {
                        "product_id": data["product"].product_id,
                        "quantity": 2,
                    },
                )()
            ],
        )

    db.refresh(data["inventory"])

    assert data["inventory"].available_quantity == 10
    assert data["inventory"].reserved_quantity == 0
