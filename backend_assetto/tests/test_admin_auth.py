import pytest

from app.config import get_settings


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
