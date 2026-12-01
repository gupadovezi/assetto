def _create_case(
    client,
    admin_headers,
    published=True,
    slug="agente-whatsapp",
    category="Automações de Processos",
):
    payload = {
        "slug": slug,
        "title": "Agente de agendamento no WhatsApp",
        "service_category": category,
        "summary": "Automação de agendamento via WhatsApp para clínica.",
        "content_markdown": "# Case\n\nDetalhes do case.",
        "published": published,
    }
    return client.post("/api/cases/admin", json=payload, headers=admin_headers)


def test_create_case_requires_admin(client):
    response = client.post(
        "/api/cases/admin",
        json={
            "slug": "sem-auth",
            "title": "x",
            "service_category": "x",
            "summary": "x",
            "content_markdown": "x",
        },
    )
    assert response.status_code == 401


def test_create_and_filter_cases_by_category(client, admin_headers):
    _create_case(client, admin_headers, slug="case-1", category="Automações de Processos")
    _create_case(client, admin_headers, slug="case-2", category="Criação de Sites")

    all_cases = client.get("/api/cases")
    assert len(all_cases.json()) == 2

    filtered = client.get("/api/cases", params={"service_category": "Criação de Sites"})
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["slug"] == "case-2"


def test_case_detail_by_slug(client, admin_headers):
    _create_case(client, admin_headers)
    detail = client.get("/api/cases/agente-whatsapp")
    assert detail.status_code == 200
    assert detail.json()["title"] == "Agente de agendamento no WhatsApp"
