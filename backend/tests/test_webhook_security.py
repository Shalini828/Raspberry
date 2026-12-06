
import hashlib
import hmac

from app.core.config import settings
from app.core.webhook_security import (
    verify_payment_webhook_signature,
)


def test_valid_webhook_signature(monkeypatch):
    secret = "test-webhook-secret"
    payload = b'{"event_id":"evt_123"}'

    monkeypatch.setattr(
        settings,
        "PAYMENT_WEBHOOK_SECRET",
        secret,
    )

    digest = hmac.new(
        secret.encode(),
        payload,
        hashlib.sha256,
    ).hexdigest()

    signature = f"sha256={digest}"

    assert verify_payment_webhook_signature(
        payload,
        signature,
    ) is True


def test_invalid_webhook_signature(monkeypatch):
    monkeypatch.setattr(
        settings,
        "PAYMENT_WEBHOOK_SECRET",
        "test-webhook-secret",
    )

    assert verify_payment_webhook_signature(
        b'{"event_id":"evt_123"}',
        "sha256=invalidsignature",
    ) is False


def test_missing_webhook_signature(monkeypatch):
    monkeypatch.setattr(
        settings,
        "PAYMENT_WEBHOOK_SECRET",
        "test-webhook-secret",
    )

    assert verify_payment_webhook_signature(
        b'{"event_id":"evt_123"}',
        "",
    ) is False


def test_missing_webhook_secret(monkeypatch):
    monkeypatch.setattr(
        settings,
        "PAYMENT_WEBHOOK_SECRET",
        None,
    )

    assert verify_payment_webhook_signature(
        b'{"event_id":"evt_123"}',
        "sha256=some-signature",
    ) is False
