def test_admin_can_publish_site_settings(client, admin_headers):
    payload = {
        "email": "equipe@assetto.com.br",
        "phone": "+55 (11) 91234-5678",
        "about": "Conteúdo institucional atualizado.",
    }
    assert client.get("/api/site").json()["phone"] == ""
    assert client.put("/api/site", json=payload).status_code == 401
    assert client.put("/api/site", json=payload, headers=admin_headers).status_code == 200
    assert client.get("/api/site").json() == payload
