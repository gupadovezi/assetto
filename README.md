# ASSETTO

Site institucional da ASSETTO, empresa de soluções tecnológicas. O FastAPI em `backend_assetto/` serve o HTML público, a API e o CMS. O painel fica em `/admin/` (fora da navegação pública). Prévia publicada: [assetto-three.vercel.app](https://assetto-three.vercel.app).

Stack, Make, CI e o mapa da API estão em [`backend_assetto/README.md`](backend_assetto/README.md).

## Layout

| Caminho | Função |
|---|---|
| `backend_assetto/` | Aplicação executável e raiz do projeto na Vercel (FastAPI, `public/`, Alembic, testes). |
| `docs/` | Contexto de produto, marca e roadmap. |
| `AGENTS.md` | Regras para quem altera o repositório. |
| `RETOMAR-ASSETTO.txt` | Resumo da etapa em andamento (SHA, deploy, pendências). |

Não copie esses arquivos: use-os como referência da área que for alterar.

## Rodando localmente

Com Docker:

```bash
cd backend_assetto
cp .env.example .env
make up
```

A API e o site ficam em `http://localhost:8000`, o OpenAPI em `/docs` e o painel em `/admin/`. O Compose sobe o Postgres, aplica `alembic upgrade head` e inicia o Uvicorn na porta 8000.

Sem Docker:

```bash
cd backend_assetto
cp .env.example .env    # ajuste DATABASE_URL para um Postgres local
python -m venv .venv && source .venv/bin/activate
make install
make migrate
make dev
```

O `.env.example` define `ENVIRONMENT=development`. Sem esse arquivo, `Settings` em `app/config.py` usa `production` — a chave local de admin não funciona nesse modo.

## Produção

O projeto Vercel usa `backend_assetto` como diretório raiz. `vercel.json` reescreve as landings para o renderizador FastAPI:

| Origem | Destino |
|---|---|
| `/` | `/public-render/home` |
| `/solucoes` | `/public-render/catalog` |
| `/solucoes/{slug}` | `/public-render/service/:slug` |
| `/admin` | `/admin/index.html` |

Slugs de serviço aceitos em `app/services/visual_content.py`, `app/routers/discovery.py` e no rewrite: `sites`, `sistemas`, `aplicativos`, `ia`, `automacao`, `integracoes`, `dados`, `cloud`, `consultoria`.

PostgreSQL entra por `DATABASE_URL` ou `POSTGRES_URL`. Em `ENVIRONMENT=production` o engine usa `NullPool`. Host `*.pooler.supabase.com` na porta 5432 (ou sem porta) é reescrito para 6543 (pooler de transação).

Saúde: `GET /health` (não existe `/api/health`). Esse endpoint não consulta o banco. O handler de `OperationalError` em `app/main.py` responde 503 com `Banco de dados indisponível.`

## Autenticação do painel

Em produção o painel exige Supabase Auth com `app_metadata.assetto_role` igual a `owner` ou `admin` (`app/services/admin_auth.py`). Somente `owner` pode `POST /api/admin-auth/invite`.

`ADMIN_API_KEY` (header `X-Admin-Api-Key`) vale só no desenvolvimento local: `ENVIRONMENT=development`, fora da Vercel (`VERCEL` ausente), chave com pelo menos 32 caracteres e diferente de `change-me-to-a-long-random-secret`.

Primeira conta `owner`:

```bash
python bootstrap_admin.py email@example.com
```

O script cria o usuário confirmado e dispara o fluxo de recuperação para definir a senha. Configure as chaves do Supabase no servidor; não as coloque no repositório.

## Site público e administração

Os POSTs de contato (`/api/contact`), newsletter (`/api/newsletter/subscribe` e `/unsubscribe`) e agendamento (`/api/booking`) são públicos. O CMS grava rascunho em `PUT /api/cms/admin/pages/{slug}` e só altera a leitura pública quando `publish` é verdadeiro.

O CTA principal é **Conversar pelo WhatsApp**. O número publicado em Comunicação → Canais de atendimento (`PUT /api/site/admin/channels`) tem prioridade; rascunho e desativação não vazam por fallback. Sem canais publicados, a API usa um telefone legado válido de `PUT /api/site` ou um destino provisório no código. **Outras opções de contato** reúne e-mail (`mailto:`) e Instagram. O Instagram só entra quando a URL HTTPS é de um perfil `instagram.com` — no painel, ou, sem canais publicados, via `PUBLIC_INSTAGRAM_URL`. Sem URL válida, o diálogo mostra “Em breve”.

Blog e newsletter continuam nas APIs e no painel, mas não entram na navegação pública (`public/site-shell.html`; o filtro de `blog` em `public/site.js`).

### HTML, mídia e cache (código atual)

- Home, catálogo e serviços saem de `app/routers/discovery.py` a partir de `public/site-shell.html` — não há rewrite para um `index.html` estático. Páginas institucionais: `/paginas/{slug}`.
- `GET /robots.txt` permite `/api/cms/images/` e aponta para `sitemap.xml`. A origem canônica é `Settings.public_site_url` (padrão `https://assettotech.com.br`, variável `PUBLIC_SITE_URL`).
- `GET /api/cms/images/{id}` só entrega imagem referenciada por conteúdo publicado. Cache: `Cache-Control: public, max-age=86400` e `CDN-Cache-Control: max-age=604800, stale-while-revalidate=86400` (a Vercel remove `s-maxage` de `Cache-Control`; ver comentário em `app/routers/media.py`).
- Prévia administrativa: `GET /admin-preview` (`X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store`).
- Respostas privadas de admin/CMS recebem `Cache-Control: private, no-store`.

## Armadilhas comuns

- **`ENVIRONMENT`**: o padrão em `Settings` é `production`. O `.env.example` é que define `development`.
- **`CORS_ORIGINS` vazio**: mesma origem. Se preenchido, origens HTTP(S) explícitas, sem caminho nem barra final (`app/config.py`).
- **`PUBLIC_INSTAGRAM_URL`**: lida em `app/config.py` e no fallback de canais comerciais (`app/services/commercial.py`); ausente de `.env.example`.
- **CI**: `.github/workflows/ci.yml` roda ruff, mypy, `node --check` nos JS de `public/`, `node --test`, pytest e `alembic upgrade head` + `pytest tests/test_postgres_audit.py` contra um serviço Postgres 18.
- **Agenda**: o booking não faz OAuth de calendário. `BOOKING_SCHEDULING_LINK` é opcional e volta no JSON da resposta (ou a URL publicada nos canais).
- **E-mail**: `EMAIL_PROVIDER=console` registra o evento e deixa `notified=false`. Com Resend, o registro só é marcado como notificado se o envio for aceito.

Detalhes de endpoints, Make e qualidade: [`backend_assetto/README.md`](backend_assetto/README.md).
