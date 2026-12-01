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

## Site e administração

Ao executar o FastAPI diretamente deste repositório, abra `http://localhost:8000/`
para acessar o site. O painel está em `/admin/`, sem link na navegação pública.
Ele permite editar informações de contato e publicar páginas compostas por
blocos de texto e imagens. Em produção, o acesso exige uma conta Supabase Auth
com `app_metadata.assetto_role` igual a `owner` ou `admin`. Somente `owner`
pode convidar outras contas.

Configure `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` como variáveis do
backend na Vercel. No Supabase Auth, autorize `ADMIN_REDIRECT_URL` na lista de
redirecionamentos e configure SMTP para enviar convites a endereços externos.
Crie a primeira conta com `python bootstrap_admin.py email@example.com` em um
ambiente que já tenha as chaves configuradas. O link de recuperação permite
definir a senha pela primeira vez. A chave `ADMIN_API_KEY` vale apenas em
desenvolvimento para compatibilidade com os testes.

Para produção, configure um PostgreSQL persistente com `DATABASE_URL`, aplique
`alembic upgrade head` e defina `ENVIRONMENT=production` e uma chave administrativa
aleatória. Para usar o frontend separado, configure o proxy do host de frontend
para encaminhar `/api/*` à API. Se acessar a API em outra origem diretamente,
defina a URL pública HTTPS da API na meta tag `assetto-api` de `index.html` e
`public/admin/index.html`, e adicione a origem do site a `CORS_ORIGINS`.
Na Vercel, use `backend_assetto` como diretório raiz do projeto FastAPI.
O frontend pode encaminhar `/api/:path*` para a origem desse projeto.

O e-mail exibido no site é editável no painel. O destinatário das notificações
é definido por `NOTIFY_TO_EMAIL` no servidor.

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
