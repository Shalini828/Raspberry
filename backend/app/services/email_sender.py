import logging

from app.core.config import settings

logger = logging.getLogger("campus_pantry.email")


def send_otp_email(to_email: str, code: str) -> None:
    """
    Prototype: no real email provider yet, so we log the code.
    Later, replace the body with an SMTP / SendGrid / SES call. Nothing else changes.
    """
    if settings.EMAIL_DEBUG:
        # print() so it always shows in the uvicorn terminal while testing
        print(f"[DEV EMAIL] OTP for {to_email}: {code}")
    else:
        logger.warning("Email sending is not configured. OTP for %s was not delivered.", to_email)