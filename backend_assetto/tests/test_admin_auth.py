import pytest

from app.config import Settings, get_settings


@pytest.mark.parametrize("logout_fails", [False, True])
def test_password_change_ends_sessions_without_retrying_the_update(
    client, monkeypatch, logout_fails
):
    from fastapi import HTTPException

    calls = []
    monkeypatch.setattr("app.routers.admin_auth.admin_user", lambda token: {})

    def request(method, path, **kwargs):
        calls.append((method, path, kwargs))
        if path == "logout" and logout_fails:
            raise HTTPException(503)
        return {}

    monkeypatch.setattr("app.routers.admin_auth.auth_request", request)
    response = client.put(
        "/api/admin-auth/password",
        headers={"Authorization": "Bearer fixture"},
        json={"password": "Isolated-Test-123"},
    )
    assert response.json() == {"ok": True, "sessions_revoked": not logout_fails}
    assert [entry[:2] for entry in calls] == [("PUT", "user"), ("POST", "logout")]
    assert calls[-1][2]["params"] == {"scope": "global"}


def test_invalid_login_does_not_reflect_password(client):
    password = "secret-marker-" * 100
    response = client.post(
        "/api/admin-auth/login", json={"email": "fixture@example.com", "password": password},
    )
    assert response.status_code == 422
    assert "secret-marker" not in response.text
    assert response.headers["cache-control"] == "private, no-store"


def test_logout_revokes_provider_session_and_disallows_cache(client, monkeypatch):
    calls = []
    monkeypatch.setattr("app.routers.admin_auth.admin_user", lambda token: {})
    monkeypatch.setattr(
        "app.routers.admin_auth.auth_request",
        lambda method, path, **kwargs: calls.append((method, path, kwargs)),
    )
    assert client.post("/api/admin-auth/logout").status_code == 401
    response = client.post("/api/admin-auth/logout", headers={"Authorization": "Bearer test"})
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    assert calls == [("POST", "logout", {"token": "test", "params": {"scope": "local"}})]


def test_admin_role_is_read_from_trusted_metadata(client, monkeypatch):
    monkeypatch.setattr(
        "app.services.admin_auth.auth_request",
        lambda *args, **kwargs: {"user_metadata": {"assetto_role": "owner"}},
    )
    assert client.get(
        "/api/cms/admin/pages", headers={"Authorization": "Bearer test"}
    ).status_code == 403


def test_shared_key_is_rejected_in_production(client, admin_headers, monkeypatch):
    monkeypatch.setattr(get_settings(), "environment", "production")
    assert client.get("/api/cms/admin/pages", headers=admin_headers).status_code == 401


def test_shared_key_is_rejected_on_vercel_even_in_development(client, admin_headers, monkeypatch):
    monkeypatch.setattr(get_settings(), "vercel", True)
    assert client.get("/api/cms/admin/pages", headers=admin_headers).status_code == 401


def test_invalid_authorization_does_not_fall_back_to_shared_key(client, admin_headers):
    response = client.get(
        "/api/cms/admin/pages", headers={**admin_headers, "Authorization": "Basic invalid"}
    )
    assert response.status_code == 401


@pytest.mark.parametrize("role", ["owner", "admin"])
def test_supabase_roles_still_have_admin_access(client, monkeypatch, role):
    monkeypatch.setattr(
        "app.services.admin_auth.auth_request",
        lambda *args, **kwargs: {"app_metadata": {"assetto_role": role}},
    )
    assert client.get(
        "/api/cms/admin/pages", headers={"Authorization": "Bearer test"}
    ).status_code == 200


@pytest.mark.parametrize("key", ["", "change-me", "change-me-to-a-long-random-secret"])
def test_no_default_or_placeholder_development_key(monkeypatch, key):
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.delenv("ADMIN_API_KEY", raising=False)
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.environment == "production"
    assert settings.admin_api_key == ""
    assert not Settings(
        _env_file=None, environment="development", admin_api_key=key  # type: ignore[call-arg]
    ).development_admin_auth_enabled


@pytest.mark.parametrize("origin", ["*", "https://*.example.com", "https://example.com/path"])
def test_cors_rejects_wildcards_and_paths(origin):
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        Settings(cors_origins=origin)


def test_cors_accepts_explicit_origins():
    settings = Settings(cors_origins="https://example.com, http://localhost:3000")
    assert settings.cors_origin_list == ["https://example.com", "http://localhost:3000"]


@pytest.mark.parametrize("role,expected", [("admin", 403), ("owner", 201)])
def test_only_owner_may_invite(client, monkeypatch, role, expected):
    calls = []
    user = {"app_metadata": {"assetto_role": role}}
    monkeypatch.setattr("app.routers.admin_auth.admin_user", lambda token: user)

    def auth(method, path, **kwargs):
        calls.append((method, path, kwargs))
        return {"id": "new-user"}

    monkeypatch.setattr("app.routers.admin_auth.auth_request", auth)
    response = client.post(
        "/api/admin-auth/invite",
        json={"email": "new-admin@example.com"},
        headers={"Authorization": "Bearer test"},
    )
    assert response.status_code == expected
    if role == "owner":
        assert calls[0][1] == "invite"
        assert calls[1][2]["body"] == {"app_metadata": {"assetto_role": "admin"}}
    else:
        assert not calls
