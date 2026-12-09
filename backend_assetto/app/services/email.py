"""Outbound notification email, abstracted behind a provider switch.

- "console" (default): logs a generic event without sending email.
- "resend": sends via the Resend API (https://resend.com). Requires
  RESEND_API_KEY to be set.

Swap in another provider (SES, Postmark, SMTP) by adding a branch here; the
rest of the app only calls `send_notification_email`.
"""

import logging

from app.config import get_settings

logger = logging.getLogger("app.email")


def send_notification_email(subject: str, body: str, *, recipient: str | None = None) -> bool:
    """Send an internal notification email to the team inbox.

    Returns True only if the email provider accepted the notification.
    Never raises: a failed notification should not fail the API request that
    triggered it (e.g. a contact form submit) — the record is already saved
    in the DB regardless.
    """
    settings = get_settings()

    if settings.email_provider == "resend" and settings.resend_api_key:
        try:
            import resend

            resend.api_key = settings.resend_api_key
            resend.Emails.send(
                {
                    "from": settings.notify_from_email,
                    "to": [recipient or settings.notify_to_email],
                    "subject": subject,
                    "text": body,
                }
            )
            return True
        except Exception:
            logger.warning("Notification email rejected or unavailable")
            return False

    # Default / fallback: log only.
    logger.info("Notification email skipped in console mode")
    return False
