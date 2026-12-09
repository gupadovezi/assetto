from tests.test_media import raster, upload


def test_initial_html_contains_only_published_brand_and_honors_variants(client, admin_headers):
    def image(width):
        return upload(client, admin_headers, raster(size=(width, 60))).json()["id"]

    default, header, custom_footer, icon, draft = (image(width) for width in range(100, 105))
    theme = "/api/cms/admin/pages/site.identidade"
    identity = {
        "title": "Identidade visual",
        "visual_only": True,
        "appearance": {
            "logo": {"media": {"image_id": default}},
            "logo-header": {"media": {"image_id": header, "width": 130}},
            "favicon": {"media": {"image_id": icon}},
        },
    }
    assert client.put(theme, headers=admin_headers, json={**identity, "publish": True}).is_success
    assert client.put(theme, headers=admin_headers, json={
        **identity, "appearance": {"logo": {"media": {"image_id": draft}}},
    }).is_success
    assert client.put("/api/cms/admin/pages/rodape-site", headers=admin_headers, json={
        "title": "Rodapé", "publish": True,
        "appearance": {"image:shared.logo": {"media": {"image_id": custom_footer}}},
    }).is_success
    for route in ("/", "/solucoes", "/solucoes/sites", "/paginas/sobre", "/paginas/contato"):
        response = client.get(route)
        assert response.is_success
        assert f'{header}?variant=display' in response.text
        assert f'{custom_footer}?variant=display' in response.text
        assert f'{icon}?variant=thumbnail' in response.text
        assert 'data-brand-slot="header" data-media-active="logo"' in response.text
        assert 'data-brand-slot="footer" data-media-active="logo"' in response.text
        assert 'style="width:130px;' in response.text
        assert draft not in response.text
        assert response.headers["cache-control"] == "no-cache"
    preview = client.get("/admin-preview?page=/")
    assert header not in preview.text and icon not in preview.text
    assert client.get(f"/api/cms/images/{draft}").status_code == 404
    assert client.put(theme, headers=admin_headers, json={
        **identity, "appearance": {"logo": {"media": {"image_id": default}}}, "publish": True,
    }).is_success
    assert f'{default}?variant=thumbnail' in client.get("/").text


def test_withdraw_article_keeps_history_and_removes_public_route(client, admin_headers):
    article_id = "3" * 32
    route = f"/api/cms/admin/article-publications/blog/{article_id}"
    fields = {
        "title": "Artigo teste",
        "slug": "artigo-retirado",
        "excerpt": "Resumo",
        "content_markdown": "Conteúdo",
    }
    assert client.put(route, json={"fields": fields}, headers=admin_headers).status_code == 200
    assert (
        client.delete(route, headers={**admin_headers, "X-CMS-Revision": "new"}).status_code == 409
    )
    assert client.delete(route, headers=admin_headers).status_code == 200
    assert client.get("/blog/artigo-retirado").status_code == 404
    history = client.get(f"/api/cms/admin/history/article:blog:{article_id}", headers=admin_headers)
    assert history.json()["versions"][0]["operation"] == "withdraw"


def test_seo_uses_only_published_metadata_and_keeps_sharing_image_private(client, admin_headers):
    image_id = upload(client, admin_headers).json()["id"]
    route = "/api/cms/admin/pages/inicio"
    seo = {
        "title": "Engenharia < & >",
        "description": "Metadados escolhidos",
        "share_title": "Compartilhar",
        "canonical": "/",
        "image_id": image_id,
        "index": False,
    }
    page = {"title": "Página inicial", "visual_only": True, "seo": seo}
    assert client.put(route, headers=admin_headers, json=page).status_code == 200
    assert "Compartilhar" not in client.get("/").text
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert (
        client.put(route, headers=admin_headers, json={**page, "publish": True}).status_code == 200
    )
    response = client.get("/")
    assert response.status_code == 200
    assert response.headers["x-robots-tag"] == "noindex, follow"
    assert "<title>Engenharia &lt; &amp; &gt;</title>" in response.text
    assert 'property="og:title" content="Compartilhar"' in response.text
    assert f'/api/cms/images/{image_id}"' in response.text
    assert client.get(f"/api/cms/images/{image_id}").status_code == 200
    assert "<loc>https://assettotech.com.br/</loc>" not in client.get("/sitemap.xml").text
    assert client.get("/admin-preview?page=/").headers["x-robots-tag"] == "noindex, nofollow"
    assert "Compartilhar" not in client.get("/admin-preview?page=/").text
    assert (
        client.put(
            route,
            headers=admin_headers,
            json={
                **page,
                "seo": {**seo, "canonical": "//example.org"},
            },
        ).status_code
        == 422
    )


def test_article_has_indexable_metadata_only_after_explicit_publication(client, admin_headers):
    article_id = "1" * 32
    image_id = upload(client, admin_headers).json()["id"]
    fields = {
        "title": "Artigo teste",
        "slug": "artigo-teste",
        "excerpt": "Resumo do artigo",
        "content_markdown": "Conteúdo",
        "seo_share_title": "Resumo social",
        "seo_image_id": image_id,
        "seo_index": "true",
    }
    draft = f"/api/cms/admin/article-drafts/blog/{article_id}"
    public = "/blog/artigo-teste"
    assert client.put(draft, headers=admin_headers, json={"fields": fields}).status_code == 200
    assert client.get(public).status_code == 404
    assert client.get(f"/api/cms/images/{image_id}").status_code == 404
    assert (
        client.put(
            f"/api/cms/admin/article-publications/blog/{article_id}",
            headers=admin_headers,
            json={"fields": fields},
        ).status_code
        == 200
    )
    rendered = client.get(public)
    assert rendered.status_code == 200
    assert 'data-public-route="blog/artigo-teste"' in rendered.text
    assert "Resumo social" in rendered.text
    assert f'/api/cms/images/{image_id}"' in rendered.text
    assert client.get(f"/api/cms/images/{image_id}").status_code == 200
    assert public in client.get("/sitemap.xml").text


def test_form_guard_rejects_traps_and_repeated_submission(client):
    payload = {"name": "Pessoa teste", "email": "fixture@example.com", "message": "Teste isolado"}
    assert (
        client.post("/api/contact", json={**payload, "website": "example.net"}).status_code == 422
    )
    for _ in range(4):
        assert client.post("/api/contact", json=payload).status_code == 201
    assert client.post("/api/contact", json=payload).status_code == 429
    assert not client.get("/api/cms/pages").json()


def test_booking_settings_published_and_private_inboxes_hidden(client, admin_headers):
    endpoint = "/api/site/admin/channels"
    settings = {
        "booking_enabled": False,
        "booking_recipient": "agenda@example.com",
        "form_recipient": "contato@example.com",
        "booking_instructions": "Instruções",
    }
    assert (
        client.put(endpoint, headers=admin_headers, json={"settings": settings}).status_code == 200
    )
    assert client.get("/api/site").json()["channels"]["booking_enabled"] is True
    assert (
        client.put(
            endpoint, headers=admin_headers, json={"settings": settings, "publish": True}
        ).status_code
        == 200
    )
    channels = client.get("/api/site").json()["channels"]
    assert channels["booking_enabled"] is False
    assert "booking_recipient" not in channels and "form_recipient" not in channels
    assert (
        client.post(
            "/api/booking", json={"name": "Pessoa teste", "email": "fixture@example.com"}
        ).status_code
        == 403
    )
