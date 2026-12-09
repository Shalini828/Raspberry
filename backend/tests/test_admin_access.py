"""
Which admins look after which universities: sharing a university with another admin and
taking it away again.

Needs the Postgres database from .env. Every test runs inside a transaction that is
rolled back, so nothing is left behind.

Run:  cd backend && pytest tests/test_admin_access.py -v
"""
import test_pickup_receipts as pickup
from sqlalchemy import select
from test_pickup_receipts import API, _user, api_as

from app.models.admin_university_assignment import AdminUniversityAssignment
from app.models.audit_log import AuditLog
from app.models.university import University

db = pickup.db
shop = pickup.shop
URL = f"{API}/admin/university-assignments"


def _assign(db, user, university):
    db.add(AdminUniversityAssignment(admin_user_id=user.user_id, university_id=university.university_id))
    db.flush()


def _has(db, user, university) -> bool:
    return db.get(AdminUniversityAssignment, (user.user_id, university.university_id),
                  populate_existing=True) is not None


def _setup(db, shop):
    """Asha looks after the shop's university; Bala is an admin with no university yet."""
    _assign(db, shop.admin, shop.university)
    bala = _user(db, shop.uid, "Bala Admin", "admin")
    return bala


def test_an_admin_sees_their_universities_and_who_looks_after_them(db, shop):
    bala = _setup(db, shop)
    with api_as(db, shop.admin) as client:
        res = client.get(URL)
    assert res.status_code == 200, res.text
    body = res.json()
    assert [u["university_id"] for u in body["universities"]] == [shop.university.university_id]
    assert [a["user_id"] for a in body["universities"][0]["admins"]] == [shop.admin.user_id]
    assert bala.user_id in {a["user_id"] for a in body["available_admins"]}
    assert shop.manager.user_id not in {a["user_id"] for a in body["available_admins"]}


def test_an_admin_can_share_their_university_and_it_is_audited(db, shop):
    bala = _setup(db, shop)
    url = f"{URL}/{shop.university.university_id}/admins/{bala.user_id}"
    with api_as(db, shop.admin) as client:
        first = client.put(url)
        again = client.put(url)
    assert first.status_code == 200 and again.status_code == 200
    assert _has(db, bala, shop.university)
    admins = {a["user_id"] for a in again.json()["universities"][0]["admins"]}
    assert admins == {shop.admin.user_id, bala.user_id}
    audits = db.scalars(select(AuditLog).where(AuditLog.action == "admin_university_grant",
                                               AuditLog.entity_id == shop.university.university_id)).all()
    assert len(audits) == 1


def test_an_admin_cannot_grant_a_university_they_do_not_have(db, shop):
    bala = _setup(db, shop)
    other = University(name=f"Elsewhere {shop.uid}")
    db.add(other)
    db.flush()
    with api_as(db, shop.admin) as client:
        res = client.put(f"{URL}/{other.university_id}/admins/{bala.user_id}")
    assert res.status_code == 404
    assert not _has(db, bala, other)


def test_only_active_admins_can_be_given_access(db, shop):
    _setup(db, shop)
    retired = _user(db, shop.uid, "Rita Admin", "admin")
    retired.is_active = False
    db.flush()
    uni = shop.university.university_id
    with api_as(db, shop.admin) as client:
        assert client.put(f"{URL}/{uni}/admins/{shop.manager.user_id}").status_code == 422
        assert client.put(f"{URL}/{uni}/admins/{retired.user_id}").status_code == 422
        assert client.put(f"{URL}/{uni}/admins/999999999").status_code == 422


def test_an_admin_can_be_removed_but_the_last_one_stays(db, shop):
    bala = _setup(db, shop)
    _assign(db, bala, shop.university)
    uni = shop.university.university_id
    with api_as(db, shop.admin) as client:
        removed = client.delete(f"{URL}/{uni}/admins/{bala.user_id}")
        last = client.delete(f"{URL}/{uni}/admins/{shop.admin.user_id}")
    assert removed.status_code == 200
    assert not _has(db, bala, shop.university)
    assert last.status_code == 409 and "at least one admin" in last.json()["detail"]
    assert _has(db, shop.admin, shop.university)


def test_an_admin_can_step_back_when_someone_else_remains(db, shop):
    bala = _setup(db, shop)
    _assign(db, bala, shop.university)
    uni = shop.university.university_id
    with api_as(db, shop.admin) as client:
        res = client.delete(f"{URL}/{uni}/admins/{shop.admin.user_id}")
    assert res.status_code == 200
    assert res.json()["universities"] == []
    assert _has(db, bala, shop.university) and not _has(db, shop.admin, shop.university)


def test_removing_someone_who_has_no_access_is_404(db, shop):
    bala = _setup(db, shop)
    with api_as(db, shop.admin) as client:
        assert client.delete(f"{URL}/{shop.university.university_id}/admins/{bala.user_id}").status_code == 404


def test_non_admins_and_unassigned_admins_are_refused(db, shop):
    bala = _setup(db, shop)
    uni = shop.university.university_id
    for user in (shop.manager, shop.attendant, shop.student_user):
        with api_as(db, user) as client:
            assert client.get(URL).status_code == 403
            assert client.put(f"{URL}/{uni}/admins/{bala.user_id}").status_code == 403
    with api_as(db, bala) as client:   # an admin with no university yet
        assert client.get(URL).status_code == 403
        assert client.put(f"{URL}/{uni}/admins/{bala.user_id}").status_code == 403
    assert not _has(db, bala, shop.university)
