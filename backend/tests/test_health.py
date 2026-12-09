from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

import app.main as main
from app.main import app

client = TestClient(app)


def test_health_is_ok_when_database_answers():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy", "application": "Campus Pantry", "database": "ok"}


class _DeadEngine:
    def connect(self):
        raise OperationalError("SELECT 1", {}, Exception("password authentication failed for user secret_user"))


def test_health_is_503_when_database_is_down(monkeypatch):
    monkeypatch.setattr(main, "engine", _DeadEngine())
    res = client.get("/health")
    assert res.status_code == 503
    assert res.json()["database"] == "unreachable"
    assert "secret_user" not in res.text     # no connection details leak out