import json
import re

import pytest

from app.services.visual_content import VISUAL_FIELDS


def test_visual_schema_retains_native_fields_and_matches_public_markup(client):
    schema = client.get("/api/cms/schema").json()
    assert len(schema["fields"]) == 12
    assert "cards.sites.title" in schema["visual"]["site.catalogo"]
    assert "hero.title" in schema["visual"]["servico-ia"]
    for route, key in re.findall(r"<!--v:([a-z0-9.-]+):([a-z0-9.]+)-->", client.get("/").text):
        assert key in VISUAL_FIELDS[route], (route, key)
    source = client.get("/service-copy.js").text.split("=", 1)[1]
    service_copy = json.loads(source.strip().rstrip(";"))
    for slug, service in service_copy.items():
        ids = [card["id"] for card in service["cards"]]
        assert len(ids) == len(set(ids))
        expected = {
            f"possibilities.cards.{id}.{kind}" for id in ids for kind in ("title", "description")
        }
        assert expected == {key for key in VISUAL_FIELDS[f"servico-{slug}"] if ".cards." in key}


def test_visual_fields_use_existing_drafts_and_publish_explicitly(client, admin_headers):
    endpoint = "/api/cms/admin/pages/inicio"
    legacy = {"vw4xgd-1": "Título legado", "historical-1": "Valor histórico"}
    base = {"title": "Início", "layout_text": legacy}
    assert client.put(endpoint, json=base, headers=admin_headers).status_code == 200
    values = {"about.description": "Rascunho visual"}
    visual = {"title": "Início", "visual_content": values, "visual_only": True}
    assert client.put(endpoint, json=visual).status_code == 401
    result = client.put(endpoint, json=visual, headers=admin_headers)
    assert result.json()["layout_text"] == legacy
    assert result.json()["semantic_content"]["home.hero.title.first"] == "Título legado"
    assert client.get("/api/cms/pages").json() == {}
    result = client.put(endpoint, json={**visual, "publish": True}, headers=admin_headers)
    assert result.status_code == 200
    assert client.get("/api/cms/pages").json()["inicio"]["visual_content"] == values
    assert client.put(endpoint, json=base, headers=admin_headers).json()["visual_content"] == values


@pytest.mark.parametrize(("route", "key", "value"), [
    ("servico-sites", "about.description", "Campo de outra página"),
    ("inicio", "hero.selector", "Seletor arbitrário"),
    ("cabecalho-site", "navigation.work.href", "javascript:alert(1)"),
    ("cabecalho-site", "navigation.work.href", "//untrusted.example"),
    ("cabecalho-site", "navigation.work.href", "mailto:external@example.com"),
    ("cabecalho-site", "navigation.work.href", "https://wa.me/5511999999999"),
    ("servico-sites", "hero.title", "x" * 181),
])
def test_visual_content_rejects_unknown_or_unsafe_values(client, admin_headers, route, key, value):
    response = client.put(
        "/api/cms/admin/pages/" + route,
        json={"title": "Teste", "visual_only": True, "visual_content": {key: value}},
        headers=admin_headers,
    )
    assert response.status_code == 422


def test_catalog_accepts_overlay_without_a_replacement_page(client, admin_headers):
    endpoint = "/api/cms/admin/pages/site.catalogo"
    data = {"title": "Catálogo", "visual_content": {"cards.sites.title": "Sites institucionais"}}
    assert client.put(endpoint, json=data, headers=admin_headers).status_code == 422
    saved = client.put(endpoint, json={**data, "visual_only": True}, headers=admin_headers)
    assert saved.status_code == 200
    assert saved.json()["visual_only"] is True
    assert client.get("/api/cms/pages").json() == {}
