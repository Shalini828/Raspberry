
import hashlib
import hmac

from app.core.config import settings


def verify_payment_webhook_signature(
    payload: bytes,
    signature: str,
) -> bool:
    """
    Verify the HMAC-SHA256 signature of a payment webhook.

    Expected signature format:
    sha256=<hexadecimal digest>
    """

    secret = settings.PAYMENT_WEBHOOK_SECRET

    if not secret or not signature:
        return False

    expected_signature = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        payload,
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(
        expected_signature,
        signature,
    )
