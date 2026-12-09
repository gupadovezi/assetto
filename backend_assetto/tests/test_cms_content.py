from pathlib import Path

import pytest
from sqlalchemy.orm import Session

from app.models.cms import ManagedPage
from app.services.cms_content import FIELDS, SCHEMA, add_semantic_content

PRIMARY_LABEL = "home.hero.cta_primary.label"
PRIMARY_HREF = "home.hero.cta_primary.href"
PRIMARY_ALIAS = FIELDS[PRIMARY_LABEL]["legacyKey"]
SECOND_OCCURRENCE = PRIMARY_ALIAS.rsplit("-", 1)[0] + "-2"


def test_schema_endpoint_matches_banner_markup(client):
    response = client.get("/api/cms/schema")
    assert response.status_code == 200
    assert {key: response.json()[key] for key in SCHEMA} == SCHEMA
    public = Path(__file__).resolve().parents[1] / "public"
    html = (public / "site-shell.html").read_text(encoding="utf-8")
    hero = html.split("<!-- HERO -->")[1].split("</section>")[0]
    for key, field in FIELDS.items():
        if field["type"] == "url":
            assert f'href="{field["default"]}" data-cms-href="{key}"' in hero
        else:
            assert f'<!--cms:{key}-->{field["default"]}' in hero


def test_semantic_conversion_keeps_reviewed_values_and_legacy_occurrences():
    original = {
        "layout_text": {
            PRIMARY_ALIAS: "Primeira ocorrência",
            SECOND_OCCURRENCE: "Outra seção",
            "orphan-1": "Texto ainda sem correspondência",
        },
        "semantic_content": {PRIMARY_LABEL: "Valor revisado"},
    }
    converted = add_semantic_content(original)
    assert converted == original
    assert add_semantic_content(converted) == converted
    unreviewed = {"layout_text": original["layout_text"]}
    assert add_semantic_content(unreviewed)["semantic_content"] == {
        PRIMARY_LABEL: "Primeira ocorrência"
    }
    assert "semantic_content" not in unreviewed


def test_home_conversion_preserves_publication_and_draft_independently(
    client, admin_headers, db_engine
):
    endpoint = "/api/cms/admin/pages/inicio"
    with Session(db_engine) as db:
        db.add(ManagedPage(
            slug="inicio",
            draft={
                "title": "Início",
                "layout_text": {PRIMARY_ALIAS: "Rascunho", "orphan-1": "Outro"},
            },
            published={"title": "Início", "layout_text": {PRIMARY_ALIAS: "Publicado"}},
        ))
        db.commit()

    draft = client.get("/api/cms/admin/pages", headers=admin_headers).json()["inicio"]["draft"]
    assert draft["semantic_content"] == {PRIMARY_LABEL: "Rascunho"}
    assert client.get("/api/cms/pages").json()["inicio"]["semantic_content"] == {
        PRIMARY_LABEL: "Publicado"
    }

    update = {"title": "Início", "semantic_content": {PRIMARY_LABEL: "Texto revisado"}}
    updated = client.put(endpoint, json=update, headers=admin_headers)
    assert updated.status_code == 200
    assert updated.json()["layout_text"]["orphan-1"] == "Outro"
    assert client.get("/api/cms/pages").json()["inicio"]["semantic_content"] == {
        PRIMARY_LABEL: "Publicado"
    }
    assert client.get("/api/cms/admin/pages").status_code == 401

    # A legacy write cannot overwrite the reviewed field or remove the orphan.
    legacy_edit = {"title": "Início", "layout_text": {PRIMARY_ALIAS: "Texto legado mais novo"}}
    for _ in range(2):
        response = client.put(endpoint, json=legacy_edit, headers=admin_headers)
        assert response.status_code == 200
        assert response.json()["semantic_content"] == update["semantic_content"]
        assert response.json()["layout_text"]["orphan-1"] == "Outro"
    published = client.put(endpoint, json={**update, "publish": True}, headers=admin_headers)
    assert published.status_code == 200
    assert client.get("/api/cms/pages").json()["inicio"]["semantic_content"] == {
        PRIMARY_LABEL: "Texto revisado"
    }


def test_unpublished_home_is_absent_and_layout_choice_preserves_legacy(client, admin_headers):
    endpoint = "/api/cms/admin/pages/inicio"
    payload = {"title": "Início", "layout_text": {PRIMARY_ALIAS: "Inédito"}}
    assert client.put(endpoint, json=payload, headers=admin_headers).status_code == 200
    assert client.get("/api/cms/pages").json() == {}
    published_payload = {"title": "Início", "layout_enabled": False, "publish": True}
    assert client.put(endpoint, json=published_payload, headers=admin_headers).status_code == 200
    public = client.get("/api/cms/pages").json()["inicio"]
    assert public["layout_enabled"] is False
    assert public["layout_text"][PRIMARY_ALIAS] == "Inédito"


@pytest.mark.parametrize("destination", [
    "#contato", "/contato", "https://wa.me/5511000000000",
    "https://www.instagram.com/assetto/", "mailto:contato@example.com?subject=Projeto",
])
def test_allowed_cta_destinations(client, admin_headers, destination):
    response = client.put(
        "/api/cms/admin/pages/inicio",
        json={"title": "Início", "semantic_content": {PRIMARY_HREF: destination}},
        headers=admin_headers,
    )
    assert response.status_code == 200


@pytest.mark.parametrize("fields", [
    {"home.invalid": "Campo desconhecido"},
    {PRIMARY_LABEL: "x" * (FIELDS[PRIMARY_LABEL]["maxLength"] + 1)},
    *({PRIMARY_HREF: value} for value in (
        "", "javascript:void(0)", "data:text/plain,x", "//example.com", "/\\example.com",
        "http://example.com", "https://user@example.com", "https://example.com:invalid",
        "mailto:invalid", "mailto:contato@example.com?subject=Oi%0aBcc:extra@example.com",
    )),
])
def test_rejects_invalid_semantic_fields(client, admin_headers, fields):
    response = client.put(
        "/api/cms/admin/pages/inicio",
        json={"title": "Início", "semantic_content": fields},
        headers=admin_headers,
    )
    assert response.status_code == 422


def test_semantic_fields_are_scoped_to_home(client, admin_headers):
    response = client.put(
        "/api/cms/admin/pages/sobre",
        json={"title": "Sobre", "semantic_content": {PRIMARY_LABEL: "Conteúdo"}},
        headers=admin_headers,
    )
    assert response.status_code == 422
