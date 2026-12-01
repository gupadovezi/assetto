def test_subscribe_new_email(client):
    response = client.post("/api/newsletter/subscribe", json={"email": "lead@example.com"})
    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "lead@example.com"
    assert body["is_active"] is True


def test_subscribe_is_idempotent(client):
    payload = {"email": "repeat@example.com"}
    first = client.post("/api/newsletter/subscribe", json=payload)
    second = client.post("/api/newsletter/subscribe", json=payload)
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]


def test_unsubscribe_then_resubscribe_reactivates(client):
    payload = {"email": "cycle@example.com"}
    client.post("/api/newsletter/subscribe", json=payload)

    unsub = client.post("/api/newsletter/unsubscribe", json=payload)
    assert unsub.status_code == 200

    resub = client.post("/api/newsletter/subscribe", json=payload)
    assert resub.status_code == 201
    assert resub.json()["is_active"] is True


def test_unsubscribe_unknown_email_returns_404(client):
    response = client.post("/api/newsletter/unsubscribe", json={"email": "ghost@example.com"})
    assert response.status_code == 404
