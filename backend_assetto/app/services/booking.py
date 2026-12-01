"""Helpers for the 'Agendar conversa' booking flow.

There's no calendar OAuth wired up here on purpose: the mockup's CTA doesn't
require the visitor to pick a slot in-page, so we treat it as a qualified
lead capture (name/email/preferred time) that the team follows up on. If a
Cal.com (or similar) embed is later added on the frontend, point
BOOKING_SCHEDULING_LINK at it and this module returns that link back to the
client so the UI can redirect/deep-link into it after submit.
"""

from app.config import get_settings


def get_scheduling_link() -> str | None:
    settings = get_settings()
    return settings.booking_scheduling_link or None
