from uuid import UUID

from sqlalchemy.orm import Session

from app.models.booking import BookingRequest


def test_create_booking_request(client, caplog, db_engine):
    caplog.set_level("INFO", logger="app.email")
    payload = {
        "name": "João Souza",
        "email": "joao@example.com",
        "phone": "+55 11 98888-7777",
        "company": "Acme",
        "preferred_datetime_text": "Terça à tarde",
        "notes": "Quero conversar sobre automação de processos.",
    }
    response = client.post("/api/booking", json=payload)
    assert response.status_code == 201
    body = response.json()
    assert body["booking"]["name"] == payload["name"]
    assert body["booking"]["status"] == "pending"
    with Session(db_engine) as db:
        booking = db.get(BookingRequest, UUID(body["booking"]["id"]))
        assert booking is not None and booking.notified is False
    assert "Notification email skipped" in caplog.text
    for field in ("name", "email", "phone", "company", "preferred_datetime_text", "notes"):
        assert payload[field] not in caplog.text


def test_list_bookings_requires_admin(client):
    response = client.get("/api/booking")
    assert response.status_code == 401


def test_list_bookings_with_admin_key(client, admin_headers):
    client.post("/api/booking", json={"name": "Ana", "email": "ana@example.com"})
    response = client.get("/api/booking", headers=admin_headers)
    assert response.status_code == 200
    assert len(response.json()) == 1
