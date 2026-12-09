from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, EmailStr, Field, SecretStr, field_validator

from app.config import get_settings
from app.services.admin_auth import admin_user, auth_request

router = APIRouter(prefix="/api/admin-auth", tags=["admin-auth"])


class EmailInput(BaseModel):
    email: EmailStr


class LoginInput(EmailInput):
    password: SecretStr = Field(min_length=1, max_length=1024)


class PasswordInput(BaseModel):
    password: SecretStr = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def check_strength(cls, password: SecretStr) -> SecretStr:
        value = password.get_secret_value()
        if not all((
            any(char.isupper() for char in value),
            any(char.islower() for char in value),
            any(char.isdigit() for char in value),
            any(not char.isalnum() and not char.isspace() for char in value),
        )):
            raise ValueError("Use maiúscula, minúscula, número e caractere especial.")
        return password


def user_for(authorization: str):
    scheme, _, token = authorization.partition(" ")
    if scheme != "Bearer" or not token:
        raise HTTPException(401, "Entre com e-mail e senha.")
    return token, admin_user(token)


@router.post("/login")
def login(payload: LoginInput):
    session = auth_request(
        "POST", "token", params={"grant_type": "password"},
        body={"email": payload.email, "password": payload.password.get_secret_value()},
    )
    user = admin_user(session["access_token"])
    return {"access_token": session["access_token"], "role": user["app_metadata"]["assetto_role"]}


@router.get("/me")
def me(authorization: str = Header(default="")):
    _, user = user_for(authorization)
    return {"email": user["email"], "role": user["app_metadata"]["assetto_role"]}


@router.post("/recover")
def recover(payload: EmailInput):
    try:
        auth_request(
            "POST", "recover", body=payload.model_dump(),
            params={"redirect_to": get_settings().admin_redirect_url},
        )
    except HTTPException as error:
        if error.status_code != 401:
            raise
    return {"ok": True}


@router.post("/logout")
def logout(authorization: str = Header(default="")):
    token, _ = user_for(authorization)
    auth_request("POST", "logout", token=token, params={"scope": "local"})
    return {"ok": True}


@router.put("/password")
def password(payload: PasswordInput, authorization: str = Header(default="")):
    token, _ = user_for(authorization)
    auth_request("PUT", "user", token=token, body={"password": payload.password.get_secret_value()})
    try:
        auth_request("POST", "logout", token=token, params={"scope": "global"})
    except HTTPException:
        # The password is already committed at the provider.
        return {"ok": True, "sessions_revoked": False}
    return {"ok": True, "sessions_revoked": True}


@router.post("/invite", status_code=201)
def invite(payload: EmailInput, authorization: str = Header(default="")):
    _, user = user_for(authorization)
    if user["app_metadata"]["assetto_role"] != "owner":
        raise HTTPException(403, "Somente o administrador geral pode convidar.")
    invited = auth_request(
        "POST", "invite", elevated=True, body=payload.model_dump(),
        params={"redirect_to": get_settings().admin_redirect_url},
    )
    try:
        auth_request(
            "PUT", "admin/users/" + invited["id"], elevated=True,
            body={"app_metadata": {"assetto_role": "admin"}},
        )
    except (HTTPException, KeyError) as error:
        raise HTTPException(
            502,
            "O convite pode ter sido emitido. "
            "Confira o papel da conta no Supabase antes de reenviar.",
        ) from error
    return {"ok": True}


@router.put("/email")
def change_email(payload: EmailInput, authorization: str = Header(default="")):
    token, _ = user_for(authorization)
    auth_request(
        "PUT", "user", token=token, body=payload.model_dump(),
        params={"redirect_to": get_settings().admin_redirect_url},
    )
    return {"ok": True}
