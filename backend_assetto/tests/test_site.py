from app.config import get_settings


def test_admin_can_publish_site_settings(client, admin_headers):
    payload = {
        "email": "equipe@example.com",
        "phone": "+55 (11) 91234-5678",
        "about": "Conteúdo institucional atualizado.",
    }
    assert client.get("/api/site").json()["phone"] == ""
    assert client.put("/api/site", json=payload).status_code == 401
    assert client.put("/api/site", json=payload, headers=admin_headers).status_code == 200
    public = client.get("/api/site").json()
    assert {key: public[key] for key in payload} == payload
    assert public["channels"]["email"] == payload["email"]
    assert public["channels"]["whatsapp_number"] == "912345678"


def test_public_contact_corrects_only_the_known_legacy_address(client, admin_headers):
    route = "/api/site/admin/channels"
    settings = client.get(route, headers=admin_headers).json()["published"]
    settings.update(
        email="contato@assetto.com.br",
        whatsapp_number="944844896",
        instagram_url="https://www.instagram.com/example/",
    )
    response = client.put(
        route, headers=admin_headers, json={"settings": settings, "publish": True}
    )
    assert response.status_code == 200
    assert response.json()["published"]["email"] == settings["email"]
    public = client.get("/api/site").json()
    assert public["email"] == public["channels"]["email"] == "contato@assettotech.com.br"
    assert public["channels"]["whatsapp_number"] == settings["whatsapp_number"]
    assert public["instagram"] == settings["instagram_url"]


def test_public_instagram_only_when_configured_with_instagram_profile(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "public_instagram_url", "https://www.instagram.com/example/")
    assert client.get("/api/site").json()["instagram"] == "https://www.instagram.com/example/"
    monkeypatch.setattr(get_settings(), "public_instagram_url", "https://instagram.com.example.org/test")
    assert "instagram" not in client.get("/api/site").json()


def test_solutions_catalog_serves_public_shell(client):
    response = client.get("/solucoes")
    assert response.status_code == 200
    assert 'id="catalog-page"' in response.text
    assert 'aria-controls="solutions-menu"' in response.text
    assert response.text.count('id="solutions-toggle"') == 1
    assert response.text.count('id="solutions-menu"') == 1
    assert 'id="catalog-index"' not in response.text


def test_individual_solution_paths_serve_the_public_shell(client):
    for slug in (
        "sites", "sistemas", "aplicativos", "ia", "automacao",
        "integracoes", "dados", "cloud", "consultoria",
    ):
        response = client.get(f"/solucoes/{slug}")
        assert response.status_code == 200
        assert 'id="content-page"' in response.text
    assert client.get("/solucoes/desconhecido").status_code == 404
