"""Shared FastAPI dependencies (auth, etc.)."""

from secrets import compare_digest

from fastapi import Header, HTTPException, status

from app.config import get_settings
from app.services.admin_auth import admin_user


def require_admin(
    authorization: str = Header(default=""), x_admin_api_key: str = Header(default="")
) -> None:
    """Validate the Supabase session and the user's administrative role."""
    if authorization.startswith("Bearer "):
        admin_user(authorization.removeprefix("Bearer "))
        return
    settings = get_settings()
    # Keep the shared-key fixture usable in local development only.
    if (
        settings.environment != "development"
        or not settings.admin_api_key
        or not compare_digest(x_admin_api_key.encode(), settings.admin_api_key.encode())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Entre com uma conta de administrador.",
        )
