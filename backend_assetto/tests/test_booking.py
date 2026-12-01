def test_create_booking_request(client):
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


def test_list_bookings_requires_admin(client):
    response = client.get("/api/booking")
    assert response.status_code == 401


def test_list_bookings_with_admin_key(client, admin_headers):
    client.post("/api/booking", json={"name": "Ana", "email": "ana@example.com"})
    response = client.get("/api/booking", headers=admin_headers)
    assert response.status_code == 200
    assert len(response.json()) == 1
