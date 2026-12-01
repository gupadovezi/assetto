"""Supabase Auth requests and server-side role enforcement."""

import httpx
from fastapi import HTTPException

from app.config import get_settings


def auth_request(method, path, *, token=None, elevated=False, body=None, params=None):
    settings = get_settings()
    key = settings.supabase_secret_key if elevated else settings.supabase_publishable_key
    if not key:
        raise HTTPException(503, "A autenticação ainda não foi configurada.")
    headers = {"apikey": key}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        response = httpx.request(
            method, settings.supabase_url.rstrip("/") + "/auth/v1/" + path,
            headers=headers, json=body, params=params, timeout=10,
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Serviço de autenticação indisponível.") from error
    if response.status_code == 429:
        raise HTTPException(429, "Aguarde antes de tentar novamente.")
    if response.is_error:
        if response.status_code >= 500 or elevated:
            raise HTTPException(502, "O Supabase não concluiu a operação.")
        raise HTTPException(401, "Credenciais ou link inválidos.")
    return response.json() if response.content else {}


def admin_user(token):
    user = auth_request("GET", "user", token=token)
    if user.get("app_metadata", {}).get("assetto_role") not in ("owner", "admin"):
        raise HTTPException(403, "Esta conta não tem acesso administrativo.")
    return user
