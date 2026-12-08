import base64

import pytest


def test_manage_page_and_image(client, admin_headers):
    payload = {"title": "Nova página", "blocks": [{"text": "Primeira versão"}]}
    assert client.put("/api/cms/admin/pages/nova-pagina", json=payload).status_code == 401
    assert client.put(
        "/api/cms/admin/pages/nova-pagina", json=payload, headers=admin_headers
    ).status_code == 200
    assert client.get("/api/cms/pages").json() == {}

    image = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB"
        "/6X+Qj0AAAAASUVORK5CYII="
    )
    uploaded = client.post(
        "/api/cms/admin/images", content=image,
        headers={**admin_headers, "Content-Type": "image/png"},
    )
    assert uploaded.status_code == 201
    image_id = uploaded.json()["id"]
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert client.get(f"/api/cms/admin/images/{image_id}").status_code == 401
    private = client.get(f"/api/cms/admin/images/{image_id}", headers=admin_headers)
    assert private.content == image
    assert private.headers["cache-control"] == "private, no-store"
    payload["blocks"][0].update(image_id=image_id, alt="Imagem de teste")
    assert client.put(
        "/api/cms/admin/pages/nova-pagina",
        json={**payload, "publish": True},
        headers=admin_headers,
    ).status_code == 200
    assert client.get("/api/cms/pages").json()["nova-pagina"]["blocks"][0]["image_id"] == image_id
    assert client.get(f"/api/cms/images/{image_id}").content == image

    assert client.put(
        "/api/cms/admin/pages/nova-pagina", json={"title": "Rascunho"}, headers=admin_headers
    ).status_code == 200
    assert client.get("/api/cms/pages").json()["nova-pagina"]["title"] == "Nova página"
    assert client.post(
        "/api/cms/admin/pages/nova-pagina/unpublish", headers=admin_headers
    ).status_code == 200
    assert client.get("/api/cms/pages").json() == {}
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404


def test_preview_shell_contains_no_private_content(client, admin_headers):
    assert client.put(
        "/api/cms/admin/pages/inicio",
        json={"title": "private-preview-test"},
        headers=admin_headers,
    ).status_code == 200
    shell = client.get("/admin-preview?page=/")
    assert shell.status_code == 200
    assert shell.headers["cache-control"] == "private, no-store"
    policy = shell.headers["content-security-policy"]
    assert "sandbox allow-scripts" in policy
    assert "allow-same-origin" not in policy
    assert "connect-src 'none'" in policy
    assert "form-action 'none'" in policy
    assert "frame-ancestors 'self'" in policy
    public = client.get("/").text
    tag = '<script src="/preview-frame.js?v=5211" defer></script>'
    entry = '<script src="/api.js?v=521"'
    assert shell.text == public.replace(entry, tag + entry, 1)
    assert "private-preview-test" not in shell.text
    assert client.get("/api/cms/admin/pages").status_code == 401
    private = client.get("/api/cms/admin/pages", headers=admin_headers)
    assert private.headers["cache-control"] == "private, no-store"
    assert private.json()["inicio"]["draft"]["title"] == "private-preview-test"
    assert client.get("/api/cms/pages").json() == {}


def test_preview_module_reuses_public_renderer_with_scoped_cors(client):
    module = client.get("/preview-modules/service-pages.js", headers={"Origin": "null"})
    assert module.content == client.get("/service-pages.js").content
    assert module.headers["access-control-allow-origin"] == "*"
    assert client.get("/preview-modules/admin.js").status_code == 404


@pytest.mark.parametrize(
    "kind, extra_fields",
    [
        ("blog", {"excerpt": "Resumo do artigo"}),
        ("cases", {"summary": "Resumo do case", "service_category": "Tecnologia"}),
    ],
)
def test_article_draft_is_private(client, admin_headers, kind, extra_fields):
    endpoint = f"/api/cms/admin/article-drafts/{kind}"
    draft_id = "a" * 32
    payload = {"fields": {"title": "Artigo em edição", "content_markdown": ""}}
    assert client.put(f"{endpoint}/{draft_id}", json=payload).status_code == 401
    response = client.put(f"{endpoint}/{draft_id}", json=payload, headers=admin_headers)
    assert response.json() == payload
    assert client.get(endpoint, headers=admin_headers).json() == {draft_id: payload}
    assert client.get("/api/cms/admin/pages", headers=admin_headers).json() == {}
    assert client.get("/api/cms/pages").json() == {}
    assert client.get(f"/api/{kind}").json() == []
    publication = f"/api/cms/admin/article-publications/{kind}/{draft_id}"
    assert client.put(publication, json=payload, headers=admin_headers).status_code == 422
    payload["fields"].update(slug="artigo", content_markdown="Conteúdo", **extra_fields)
    assert client.put(publication, json=payload, headers=admin_headers).status_code == 200
    assert client.put(publication, json=payload, headers=admin_headers).status_code == 200
    assert [post["slug"] for post in client.get(f"/api/{kind}").json()] == ["artigo"]
    payload["fields"]["content_markdown"] = "Novo rascunho"
    response = client.put(f"{endpoint}/{draft_id}", json=payload, headers=admin_headers)
    assert response.status_code == 200
    assert client.get(f"/api/{kind}/artigo").json()["content_markdown"] == "Conteúdo"
