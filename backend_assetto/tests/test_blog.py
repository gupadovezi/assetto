def _create_post(client, admin_headers, published=True, slug="agentes-de-ia"):
    payload = {
        "slug": slug,
        "title": "Agentes de IA para operações",
        "excerpt": "Como agentes de IA reduzem filas no atendimento.",
        "content_markdown": "# Conteúdo\n\nTexto do post.",
        "author_name": "Equipe Assetto",
        "published": published,
    }
    return client.post("/api/blog/admin", json=payload, headers=admin_headers)


def test_create_post_requires_admin(client):
    response = client.post(
        "/api/blog/admin",
        json={
            "slug": "sem-auth",
            "title": "x",
            "excerpt": "x",
            "content_markdown": "x",
        },
    )
    assert response.status_code == 401


def test_create_and_read_published_post(client, admin_headers):
    created = _create_post(client, admin_headers)
    assert created.status_code == 201

    listing = client.get("/api/blog")
    assert listing.status_code == 200
    assert len(listing.json()) == 1

    detail = client.get("/api/blog/agentes-de-ia")
    assert detail.status_code == 200
    assert detail.json()["title"] == "Agentes de IA para operações"


def test_unpublished_post_not_in_public_list(client, admin_headers):
    _create_post(client, admin_headers, published=False, slug="rascunho")

    listing = client.get("/api/blog")
    assert listing.json() == []

    detail = client.get("/api/blog/rascunho")
    assert detail.status_code == 404


def test_duplicate_slug_conflicts(client, admin_headers):
    _create_post(client, admin_headers)
    dup = _create_post(client, admin_headers)
    assert dup.status_code == 409


def test_update_and_delete_post(client, admin_headers):
    created = _create_post(client, admin_headers).json()

    updated = client.patch(
        f"/api/blog/admin/{created['id']}",
        json={"title": "Novo título"},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Novo título"

    deleted = client.delete(f"/api/blog/admin/{created['id']}", headers=admin_headers)
    assert deleted.status_code == 204

    detail = client.get("/api/blog/agentes-de-ia")
    assert detail.status_code == 404
