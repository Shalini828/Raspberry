from datetime import datetime, timedelta, timezone
from pathlib import Path
import shutil
from uuid import uuid4

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

import app.models  # register all model metadata for the isolated test database
from app.core import deps
from app.core.config import settings
from app.core.security import create_access_token
from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models.email_otp import EmailOTP
from app.models.student import Student
from app.models.university import University
from app.models.user import User
from app.services import email_verification


@pytest.fixture
def api(monkeypatch):
    scratch = Path(__file__).parent / f".api-test-{uuid4().hex}"
    scratch.mkdir()
    engine = create_engine(f"sqlite:///{scratch / 'verification-api.sqlite3'}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(scratch / "private-uploads"))
    sent = []
    monkeypatch.setattr(email_verification, "send_otp_email", lambda email, code: sent.append((email, code)))

    def override_db():
        with Session(engine, expire_on_commit=False) as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as client:
        university = University(name="Test U", email_domain="gbu.ac.in")
        app_db = Session(engine, expire_on_commit=False)
        app_db.add(university)
        app_db.flush()

        def account(email, role="student", name="Test User"):
            user = User(name=name, email=email, password_hash="unused", role=role)
            app_db.add(user)
            app_db.flush()
            student = None
            if role == "student":
                student = Student(user_id=user.user_id, university_id=university.university_id,
                                  enrollment_number=f"ENR-{user.user_id}", verification_status="pending")
                app_db.add(student)
                app_db.flush()
            return user, student

        student, student_row = account("student@gbu.ac.in")
        other_student, other_row = account("other@gbu.ac.in")
        admin, _ = account("admin@gbu.ac.in", role="admin", name="Admin")
        app_db.commit()
        result = {
            "client": client,
            "session": app_db,
            "student": student,
            "student_row": student_row,
            "other": other_student,
            "other_row": other_row,
            "admin": admin,
            "sent": sent,
            "token": lambda user: create_access_token(user.user_id, user.role)[0],
        }
        yield result
        app_db.close()
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()
    shutil.rmtree(scratch)


def auth(user):
    return {"Authorization": f"Bearer {create_access_token(user.user_id, user.role)[0]}"}


def test_otp_request_requires_auth_and_returns_private_production_response(api, monkeypatch):
    client = api["client"]
    assert client.post("/api/v1/students/verify/email/request").status_code == 401
    assert client.post("/api/v1/students/verify/email/confirm", json={"otp": "123456"}).status_code == 401
    monkeypatch.setattr(settings, "EMAIL_DEBUG", False)
    monkeypatch.setattr(settings, "APP_ENV", "production")
    response = client.post("/api/v1/students/verify/email/request", headers=auth(api["student"]))
    assert response.status_code == 200
    assert response.json()["dev_otp"] is None
    assert "otp_hash" not in response.text
    assert api["sent"]


def test_otp_confirmation_success_and_failure(api, monkeypatch):
    client = api["client"]
    monkeypatch.setattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 0)
    assert client.post("/api/v1/students/verify/email/request", headers=auth(api["student"])).status_code == 200
    code = api["sent"][-1][1]
    bad = client.post("/api/v1/students/verify/email/confirm", headers=auth(api["student"]), json={"otp": "000000" if code != "000000" else "000001"})
    assert bad.status_code == 400
    good = client.post("/api/v1/students/verify/email/confirm", headers=auth(api["student"]), json={"otp": code})
    assert good.status_code == 200
    assert good.json()["institutional_email_verified"] is True
    assert good.json()["verification_status"] == "verified"


def test_cumulative_attempts_resend_cooldown_and_lockout(api, monkeypatch):
    monkeypatch.setattr(settings, "OTP_MAX_ATTEMPTS", 2)
    monkeypatch.setattr(settings, "OTP_LOCKOUT_MINUTES", 5)
    client = api["client"]
    headers = auth(api["student"])
    assert client.post("/api/v1/students/verify/email/request", headers=headers).status_code == 200
    assert client.post("/api/v1/students/verify/email/confirm", headers=headers, json={"otp": "111111"}).status_code == 400
    cooldown = client.post("/api/v1/students/verify/email/request", headers=headers)
    assert cooldown.status_code == 429
    monkeypatch.setattr(settings, "OTP_RESEND_COOLDOWN_SECONDS", 0)
    assert client.post("/api/v1/students/verify/email/request", headers=headers).status_code == 200
    assert client.post("/api/v1/students/verify/email/confirm", headers=headers, json={"otp": "222222"}).status_code == 429
    assert client.post("/api/v1/students/verify/email/request", headers=headers).status_code == 429
    api["session"].refresh(api["student_row"])
    assert api["student_row"].email_otp_failed_attempts == 2
    assert api["student_row"].email_otp_locked_until is not None


def test_expired_lockout_resets_counter_and_allows_new_request(api):
    row = api["student_row"]
    row.email_otp_failed_attempts = settings.OTP_MAX_ATTEMPTS
    row.email_otp_locked_until = datetime.now(timezone.utc) - timedelta(seconds=1)
    api["session"].commit()
    response = api["client"].post("/api/v1/students/verify/email/request", headers=auth(api["student"]))
    assert response.status_code == 200
    api["session"].refresh(row)
    assert row.email_otp_failed_attempts == 0
    assert row.email_otp_locked_until is None


def test_expired_otp_is_rejected(api):
    client = api["client"]
    headers = auth(api["student"])
    assert client.post("/api/v1/students/verify/email/request", headers=headers).status_code == 200
    otp = api["session"].scalar(select(EmailOTP).where(EmailOTP.user_id == api["student"].user_id))
    otp.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    api["session"].commit()
    response = client.post("/api/v1/students/verify/email/confirm", headers=headers, json={"otp": api["sent"][-1][1]})
    assert response.status_code == 400


def test_delivery_failure_invalidates_code(api, monkeypatch):
    def fail(_email, _code):
        raise email_verification.EmailDeliveryError("provider unavailable")
    monkeypatch.setattr(email_verification, "send_otp_email", fail)
    response = api["client"].post("/api/v1/students/verify/email/request", headers=auth(api["student"]))
    assert response.status_code == 503
    otp = api["session"].scalar(select(EmailOTP).where(EmailOTP.user_id == api["student"].user_id))
    assert otp.consumed_at is not None


def test_shopping_guard_requires_verified_status(api):
    """Team decision: any verified student can shop (email OTP or ID card)."""
    headers = auth(api["student"])
    test_app = FastAPI()
    test_app.dependency_overrides[get_db] = app.dependency_overrides[get_db]
    test_app.get("/shopping")(lambda student=Depends(deps.require_verified_student): {"ok": True})
    client = TestClient(test_app)
    assert client.get("/shopping", headers=headers).status_code == 403
    row = api["student_row"]
    row.verification_status = "verified"  # e.g. verified by ID card OCR, no institutional email
    row.institutional_email_verified = False
    api["session"].commit()
    assert client.get("/shopping", headers=headers).status_code == 200


def test_removed_duplicate_document_queue_is_gone(api):
    """ID cards go through /students/verify/id-card and /admin/verifications only."""
    paths = api["client"].get("/openapi.json").json()["paths"]
    assert not any("/verification/document" in path for path in paths)
