import json

from app.services.page_structure import HOME
from tests.test_media import raster, upload


def revision(response):
    return json.loads(response.headers["X-CMS-State"])["revision"]


def test_structure_draft_and_protected_sections(client, admin_headers):
    endpoint = "/api/cms/admin/pages/inicio"
    order = [HOME[0], HOME[3], HOME[2], HOME[1], *HOME[4:]]
    payload = {
        "title": "Página inicial",
        "visual_only": True,
        "structure": {"order": order, "hidden": ["home.principles"]},
        "visual_content": {"principles.description": "Conteúdo preservado"},
    }
    saved = client.put(endpoint, json=payload, headers={**admin_headers, "X-CMS-Revision": "new"})
    assert saved.status_code == 200
    assert client.get("/api/cms/pages").json() == {}
    stale = client.put(endpoint, json=payload, headers={**admin_headers, "X-CMS-Revision": "new"})
    assert stale.status_code == 409
    bad = {**payload, "structure": {"order": order, "hidden": ["home.contact"]}}
    assert client.put(endpoint, json=bad, headers=admin_headers).status_code == 422
    bad["structure"] = {"order": [*order[1:], order[0]], "hidden": []}
    assert client.put(endpoint, json=bad, headers=admin_headers).status_code == 422
    publish = client.put(
        endpoint,
        json={**payload, "publish": True},
        headers={
            **admin_headers,
            "X-CMS-Revision": revision(saved),
        },
    )
    assert publish.status_code == 200
    public = client.get("/api/cms/pages").json()["inicio"]
    assert public["structure"] == payload["structure"]
    assert public["visual_content"] == payload["visual_content"]


def test_restore_retention_and_optimistic_conflict(client, admin_headers):
    endpoint = "/api/cms/admin/pages/projeto"
    history = "/api/cms/admin/history/projeto"
    current = "new"
    for index in range(22):
        response = client.put(
            endpoint,
            headers={**admin_headers, "X-CMS-Revision": current},
            json={"title": f"Versão {index}", "publish": True},
        )
        assert response.status_code == 200
        current = revision(response)
    assert client.get(history).status_code == 401
    versions = client.get(history, headers=admin_headers).json()["versions"]
    assert len(versions) == 20
    assert versions[0]["snapshot"]["title"] == "Versão 21"
    assert versions[-1]["snapshot"]["title"] == "Versão 2"
    key = versions[-1]["id"]
    assert (
        client.post(
            f"{history}/{key}",
            headers={
                **admin_headers,
                "X-CMS-Revision": "new",
            },
        ).status_code
        == 409
    )
    restored = client.post(
        f"{history}/{key}",
        headers={
            **admin_headers,
            "X-CMS-Revision": current,
        },
    ).json()
    assert restored["draft"]["title"] == "Versão 2"
    assert restored["state"]["pending"]
    assert list(client.get("/api/cms/pages").json()) == ["projeto"]
    assert client.get("/api/cms/pages").json()["projeto"]["title"] == "Versão 21"
    compared = client.get(history, headers=admin_headers).json()["changes"]
    assert {"field": "title", "before": "Versão 21", "after": "Versão 2"} in compared


def test_historical_references_and_audited_unreferenced_deletion(client, admin_headers):
    asset = upload(client, admin_headers).json()["id"]
    endpoint = "/api/cms/admin/pages/projeto"
    original = {
        "title": "Projeto",
        "publish": True,
        "blocks": [{"image_id": asset, "alt": "Imagem"}],
    }
    assert client.put(endpoint, headers=admin_headers, json=original).status_code == 200
    current = {**original, "blocks": []}
    assert client.put(endpoint, headers=admin_headers, json=current).status_code == 200
    assert client.get(f"/api/cms/images/{asset}").status_code == 404
    assert client.delete(f"/api/cms/admin/images/{asset}", headers=admin_headers).status_code == 409
    unused = upload(
        client, admin_headers, filename="outra.png", content=raster(size=(64, 64))
    ).json()["id"]
    assert (
        client.delete(f"/api/cms/admin/images/{unused}", headers=admin_headers).status_code == 200
    )
    audit = client.get("/api/cms/admin/history/media-deletions", headers=admin_headers).json()
    assert audit["versions"][0]["operation"] == "delete"
    assert audit["versions"][0]["actor"] == "admin local"
