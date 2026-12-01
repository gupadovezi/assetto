# Assetto Backend

API que sustenta o site institucional da Assetto (mockup em `Assetto Site.dc.html`): captura de leads, newsletter, CMS de blog/cases e solicitações de "Agendar conversa".

## Stack

FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL. Testes com pytest sobre SQLite em memória (sem dependência externa).

## Rodando localmente

Com Docker (recomendado):

```bash
cd backend
cp .env.example .env
make up          # sobe Postgres + API, aplica migrations automaticamente
```

API disponível em `http://localhost:8000`, docs interativas em `http://localhost:8000/docs`.

Sem Docker:

```bash
cd backend
cp .env.example .env    # ajuste DATABASE_URL para um Postgres local
python -m venv .venv && source .venv/bin/activate
make install
make migrate
make dev
```

## Testes e qualidade

```bash
make check     # ruff + mypy + pytest
make test      # só os testes
make lint
make format
```

CI roda os mesmos checks a cada push/PR que toque `backend/` (`.github/workflows/ci.yml`).

## Endpoints principais

| Recurso | Método/Rota | Auth |
|---|---|---|
| Contato | `POST /api/contact` | pública |
| Newsletter | `POST /api/newsletter/subscribe`, `POST /api/newsletter/unsubscribe` | pública |
| Agendar conversa | `POST /api/booking` | pública |
| Agendar conversa (listar) | `GET /api/booking` | admin |
| Blog (público) | `GET /api/blog`, `GET /api/blog/{slug}` | pública |
| Blog (CMS) | `POST/PATCH/DELETE /api/blog/admin/...` | admin |
| Cases (público) | `GET /api/cases`, `GET /api/cases/{slug}` | pública |
| Cases (CMS) | `POST/PATCH/DELETE /api/cases/admin/...` | admin |
| Health | `GET /health` | pública |

Endpoints admin exigem o header `X-Admin-Api-Key: <ADMIN_API_KEY>` (ver `.env`).

## Decisões de escopo

- **Booking sem OAuth de calendário**: o CTA "Agendar conversa" do mockup não expõe um seletor de horário — o endpoint captura o lead qualificado (nome/e-mail/horário preferido) e opcionalmente retorna um `scheduling_link` (ex: Cal.com) via `BOOKING_SCHEDULING_LINK`, se configurado. Se o frontend evoluir para um embed de calendário, plugue a integração real em `app/services/booking.py`.
- **Auth admin simples**: chave compartilhada via header, suficiente para 1-2 operadores atualizando blog/cases. Trocar por JWT/sessão se o time de conteúdo crescer.
- **E-mail com fallback "console"**: sem `RESEND_API_KEY` configurado, notificações só são logadas — não bloqueia dev/CI. Setar `EMAIL_PROVIDER=resend` em produção.
