"""
Team rule: confirming the university email is a first step; shopping needs the student ID
card to be verified. The server enforces it (require_verified_student), not only the web app.

Run:  cd backend && pytest tests/test_shopping_needs_id_card.py -v
"""
import test_pickup_receipts as pickup
from test_pickup_receipts import API, api_as

db = pickup.db
shop = pickup.shop


def _order_body(shop):
    return {"pantry_id": shop.pantry.pantry_id, "items": [{"product_id": shop.noodles.product_id, "quantity": 1}]}


def test_an_email_only_student_cannot_order_or_browse(db, shop):
    shop.student.verification_method = "institutional_email"
    db.flush()
    with api_as(db, shop.student_user) as client:
        order = client.post(f"{API}/orders", json=_order_body(shop))
        products = client.get(f"{API}/pantries/{shop.pantry.pantry_id}/products")
    assert order.status_code == 403 and "student ID card" in order.json()["detail"]
    assert products.status_code == 403


def test_an_id_card_verified_student_can_order(db, shop):
    shop.student.verification_method = "id_card"
    db.flush()
    with api_as(db, shop.student_user) as client:
        res = client.post(f"{API}/orders", json=_order_body(shop))
    assert res.status_code == 201, res.text
