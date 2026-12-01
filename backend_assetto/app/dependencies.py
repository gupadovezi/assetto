"""Shared FastAPI dependencies (auth, etc.)."""

from secrets import compare_digest

from fastapi import Header, HTTPException, status

from app.config import get_settings


def require_admin(x_admin_api_key: str = Header(default="")) -> None:
    """Protects CMS write endpoints (blog posts, case studies).

    Simple shared-secret auth via the `X-Admin-Api-Key` header. This is enough
    for a small internal CMS; swap for real user auth (JWT/session) if the
    admin surface grows beyond one or two operators.
    """
    settings = get_settings()
    if (
        not settings.admin_api_key
        or (settings.environment == "production" and len(settings.admin_api_key) < 32)
        or not compare_digest(x_admin_api_key.encode(), settings.admin_api_key.encode())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid admin API key.",
        )
