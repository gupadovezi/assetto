from uuid import UUID

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.contact import ContactLead


def test_create_contact_lead(client, caplog, db_engine):
    caplog.set_level("INFO", logger="app.email")
    payload = {
        "name": "Maria Silva",
        "email": "maria@example.com",
        "phone": "+55 11 90000-0000",
        "company": "Exemplo Ltda",
        "service_interest": "Soluções com IA",
        "message": "Gostaria de saber mais sobre agentes de IA para atendimento.",
        "source": "contact_form",
    }
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 201
    body = response.json()
    assert body["name"] == payload["name"]
    assert body["email"] == payload["email"]
    assert body["service_interest"] == payload["service_interest"]
    assert "id" in body
    with Session(db_engine) as db:
        lead = db.get(ContactLead, UUID(body["id"]))
        assert lead is not None and lead.notified is False
    assert "Notification email skipped" in caplog.text
    for field in ("name", "email", "phone", "company", "message"):
        assert payload[field] not in caplog.text


def test_create_contact_lead_requires_message(client):
    payload = {"name": "Maria Silva", "email": "maria@example.com", "message": ""}
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 422


def test_notification_provider_failure_does_not_log_personal_data(client, caplog, monkeypatch):
    monkeypatch.setattr(get_settings(), "email_provider", "resend")
    monkeypatch.setattr(get_settings(), "resend_api_key", "isolated-test-key")
    payload = {
        "name": "Maria Silva",
        "email": "maria@example.com",
        "message": "Mensagem privada para a ASSETTO.",
    }

    def fail_notification(provider_payload):
        raise RuntimeError(provider_payload["text"])

    monkeypatch.setattr("resend.Emails.send", fail_notification)
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 201
    assert "Notification email rejected or unavailable" in caplog.text
    for value in payload.values():
        assert value not in caplog.text


def test_create_contact_lead_rejects_invalid_email(client):
    payload = {"name": "Maria Silva", "email": "not-an-email", "message": "Olá!"}
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 422
