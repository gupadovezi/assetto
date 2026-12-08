import pytest

from app.config import get_settings


def test_channels_are_private_until_explicit_publication(client, admin_headers, monkeypatch):
    endpoint = "/api/site/admin/channels"
    monkeypatch.setattr(get_settings(), "public_instagram_url", "https://instagram.com/legacy")
    assert client.get(endpoint).status_code == 401
    assert client.put(endpoint, json={"settings": {}}).status_code == 401
    initial = client.get(endpoint, headers=admin_headers)
    assert initial.headers["cache-control"] == "private, no-store"
    assert initial.json()["published"]["whatsapp_number"] == "972915771"
    new = {
        **initial.json()["published"],
        "whatsapp_enabled": False,
        "whatsapp_country": "+55",
        "whatsapp_area": "(12)",
        "whatsapp_number": "91234-5678",
        "whatsapp_service_messages": {"sites": "Quero conversar sobre um site."},
        "email": "alternate@example.com",
        "email_subject": "Projeto",
        "instagram_enabled": False,
        "instagram_url": "",
        "form_enabled": False,
        "form_recipient": "private@example.com",
    }
    response = client.put(endpoint, json={"settings": new}, headers=admin_headers)
    assert response.status_code == 200
    saved = response.json()["draft"]
    assert (saved["whatsapp_country"], saved["whatsapp_area"], saved["whatsapp_number"]) == (
        "55", "12", "912345678",
    )
    published = client.get("/api/site").json()
    assert published["channels"]["whatsapp_enabled"] is True
    assert published["instagram"] == "https://instagram.com/legacy"
    assert "private@example.com" not in str(published)
    response = client.put(
        endpoint, json={"settings": saved, "publish": True}, headers=admin_headers,
    )
    assert response.status_code == 200
    assert response.json()["draft"] is None
    public = client.get("/api/site").json()
    assert public["channels"]["email"] == "alternate@example.com"
    assert public["channels"]["whatsapp_enabled"] is False
    assert public["channels"]["whatsapp_service_messages"] == {
        "sites": "Quero conversar sobre um site.",
    }
    assert public["channels"]["instagram_enabled"] is False
    assert "instagram" not in public
    assert "form_recipient" not in public["channels"]
    assert client.get("/api/cms/pages").json() == {}
    assert client.get("/api/cms/admin/pages", headers=admin_headers).json() == {}
    assert client.post("/api/contact", json={
        "name": "Contato de teste", "email": "visitor@example.com", "message": "Mensagem de teste.",
    }).status_code == 403


@pytest.mark.parametrize(("key", "value"), [
    ("whatsapp_country", "1234"),
    ("whatsapp_number", "abc"),
    ("whatsapp_number", "123456789"),
    ("whatsapp_service_messages", {"other": "Mensagem"}),
    ("email", "not-an-email"),
    ("email_subject", "subject\nCc: another@example.com"),
    ("form_recipient", "bad-address"),
    ("instagram_url", "http://instagram.com/profile"),
    ("instagram_url", "https://instagram.com.example.com/profile"),
    ("instagram_url", "https://instagram.com/.."),
    ("instagram_url", "https://instagram.com/reels"),
    ("form_destination", "javascript:alert(1)"),
    ("form_destination", "//example.com/contact"),
])
def test_channel_settings_reject_invalid_values(client, admin_headers, key, value):
    endpoint = "/api/site/admin/channels"
    response = client.put(endpoint, json={"settings": {key: value}}, headers=admin_headers)
    assert response.status_code == 422


def test_contact_uses_published_recipient_only(client, admin_headers, monkeypatch):
    recipients = []

    def notification(**kwargs):
        recipients.append(kwargs["recipient"])
        return True

    monkeypatch.setattr("app.routers.contact.send_notification_email", notification)
    endpoint = "/api/site/admin/channels"
    settings = {"form_recipient": "commercial@example.com", "form_destination": "/#agendar"}
    request = {
        "name": "Contato de teste", "email": "visitor@example.com", "message": "Mensagem de teste.",
    }
    response = client.put(endpoint, json={"settings": settings}, headers=admin_headers)
    assert response.status_code == 200
    assert client.post("/api/contact", json=request).status_code == 201
    assert recipients == [None]
    assert client.put(
        endpoint, json={"settings": settings, "publish": True}, headers=admin_headers,
    ).status_code == 200
    assert client.get("/api/site").json()["channels"]["form_destination"] == "/#agendar"
    assert client.post("/api/contact", json=request).status_code == 201
    assert recipients == [None, "commercial@example.com"]
