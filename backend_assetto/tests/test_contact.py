def test_create_contact_lead(client):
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


def test_create_contact_lead_requires_message(client):
    payload = {"name": "Maria Silva", "email": "maria@example.com", "message": ""}
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 422


def test_create_contact_lead_rejects_invalid_email(client):
    payload = {"name": "Maria Silva", "email": "not-an-email", "message": "Olá!"}
    response = client.post("/api/contact", json=payload)
    assert response.status_code == 422
