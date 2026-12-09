from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.cms import ManagedPage
from app.services.commercial import COMMERCIAL_KEY
from app.services.visual_content import SERVICES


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


def test_contact_editor_and_public_api_correct_legacy_address(client, admin_headers, db_engine):
    route = "/api/site/admin/channels"
    settings = client.get(route, headers=admin_headers).json()["published"]
    settings.update(
        email="contato@assetto.com.br",
        whatsapp_number="944844896",
        instagram_url="https://www.instagram.com/example/",
        form_recipient="triagem@example.com",
    )
    with Session(db_engine) as db:
        db.add(ManagedPage(
            slug=COMMERCIAL_KEY, published=settings, draft={**settings, "email_subject": "Teste"}
        ))
        db.commit()
    response = client.get(route, headers=admin_headers)
    assert response.status_code == 200
    for key in ("published", "draft"):
        assert response.json()[key]["email"] == "contato@assettotech.com.br"
        assert response.json()[key]["form_recipient"] == settings["form_recipient"]
    public = client.get("/api/site").json()
    assert public["email"] == public["channels"]["email"] == "contato@assettotech.com.br"
    assert public["channels"]["whatsapp_number"] == settings["whatsapp_number"]
    assert public["instagram"] == settings["instagram_url"]
    with Session(db_engine) as db:
        stored = db.get_one(ManagedPage, COMMERCIAL_KEY)
        assert stored.published is not None
        assert stored.published["email"] == stored.draft["email"] == settings["email"]


def test_public_instagram_only_when_configured_with_instagram_profile(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "public_instagram_url", "https://www.instagram.com/example/")
    assert client.get("/api/site").json()["instagram"] == "https://www.instagram.com/example/"
    monkeypatch.setattr(get_settings(), "public_instagram_url", "https://instagram.com.example.org/test")
    assert "instagram" not in client.get("/api/site").json()


def test_published_form_requirements_are_enforced_on_the_server(client, admin_headers):
    route = "/api/site/admin/channels"
    settings = client.get(route, headers=admin_headers).json()["published"]
    settings.update(
        form_field_labels={"phone": "Telefone comercial"},
        form_required_fields=["phone"],
        booking_required_fields=["company"],
    )
    payload = {"settings": settings, "publish": True}
    assert client.put(route, headers=admin_headers, json=payload).status_code == 200
    channels = client.get("/api/site").json()["channels"]
    assert channels["form_field_labels"] == {"phone": "Telefone comercial"}
    caller = {"name": "Pessoa Teste", "email": "teste@example.com"}
    contact = {**caller, "message": "Teste local."}
    assert client.post("/api/contact", json=contact).status_code == 422
    assert client.post("/api/booking", json=caller).status_code == 422
    assert client.post(
        "/api/contact", json={**contact, "phone": "11999999999"}
    ).status_code == 201
    assert client.post("/api/booking", json={**caller, "company": "Teste"}).status_code == 201


def test_demo_caption_and_state_copy_follow_cms_publication(client, admin_headers):
    page = "/api/cms/admin/pages/servico-sites"
    copy = {"demo.caption": "Exemplo editorial", "demo.states.2.description": "Estado revisado"}
    payload = {"title": "Sites", "visual_only": True, "visual_content": copy}
    assert client.put(page, headers=admin_headers, json=payload).status_code == 200
    assert "servico-sites" not in client.get("/api/cms/pages").json()
    publication = client.put(page, headers=admin_headers, json={**payload, "publish": True})
    assert publication.status_code == 200
    assert client.get("/api/cms/pages").json()["servico-sites"]["visual_content"] == copy


def test_catalog_can_reorder_optional_sections_and_hide_known_cards(client, admin_headers):
    route = "/api/cms/admin/pages/site.catalogo"
    structure = {
        "order": ["catalog.hero", "catalog.closing", "catalog.cards"],
        "hidden": ["catalog.card.sites"],
        "cards": ["catalog.card." + slug for slug in reversed(SERVICES)],
    }
    payload = {"title": "Catálogo", "visual_only": True, "structure": structure}
    assert client.put(route, headers=admin_headers, json=payload).status_code == 200
    assert "site.catalogo" not in client.get("/api/cms/pages").json()
    invalid = {**payload, "structure": {**structure, "hidden": ["catalog.hero"]}}
    assert client.put(route, headers=admin_headers, json=invalid).status_code == 422
    published = client.put(route, headers=admin_headers, json={**payload, "publish": True})
    assert published.status_code == 200
    assert client.get("/api/cms/pages").json()["site.catalogo"]["structure"] == structure


def test_form_cannot_hide_essential_or_required_fields(client, admin_headers):
    route = "/api/site/admin/channels"
    settings = client.get(route, headers=admin_headers).json()["published"]
    for patch in (
        {"form_hidden_fields": ["email"]},
        {"booking_hidden_fields": ["phone"], "booking_required_fields": ["phone"]},
    ):
        payload = {"settings": {**settings, **patch}}
        assert client.put(route, headers=admin_headers, json=payload).status_code == 422
    settings["form_hidden_fields"] = ["phone"]
    response = client.put(
        route, headers=admin_headers, json={"settings": settings, "publish": True}
    )
    assert response.status_code == 200
    created = client.post("/api/contact", json={
        "name": "Pessoa Teste", "email": "teste@example.com",
        "message": "Validação descartável.", "phone": "11999999999",
    })
    assert created.status_code == 201
    assert created.json()["phone"] is None


def test_menu_status_uses_publication_instead_of_pending_draft(client, admin_headers):
    page = "/api/cms/admin/pages/pagina-teste"
    management = "/api/cms/admin/pages"
    settings = {"title": "Página de teste", "show_in_menu": True}
    assert client.put(page, headers=admin_headers, json=settings).status_code == 200
    draft = client.get(management, headers=admin_headers).json()["pagina-teste"]
    assert not draft["published_in_menu"]
    response = client.put(page, headers=admin_headers, json={**settings, "publish": True})
    assert response.status_code == 200
    changed = client.put(page, headers=admin_headers, json={**settings, "show_in_menu": False})
    assert changed.status_code == 200
    current = client.get(management, headers=admin_headers).json()["pagina-teste"]
    assert current["published_in_menu"]
    assert not current["draft"]["show_in_menu"]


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
