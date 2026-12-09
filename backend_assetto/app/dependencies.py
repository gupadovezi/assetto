"""Shared FastAPI dependencies (auth, etc.)."""

from secrets import compare_digest

from fastapi import Header, HTTPException, status

from app.config import get_settings
from app.services.admin_auth import admin_user


def require_admin(
    authorization: str = Header(default=""), x_admin_api_key: str = Header(default="")
) -> str:
    """Validate the Supabase session and the user's administrative role."""
    if authorization.startswith("Bearer "):
        user = admin_user(authorization.removeprefix("Bearer "))
        return str(user.get("email") or user.get("id") or "")
    settings = get_settings()
    # Keep the shared-key fixture usable in local development only.
    if (
        authorization
        or not settings.development_admin_auth_enabled
        or not compare_digest(x_admin_api_key.encode(), settings.admin_api_key.encode())
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Entre com uma conta de administrador.",
        )
    return "admin local"
