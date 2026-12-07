# ASSETTO

Site institucional da ASSETTO, empresa de soluções tecnológicas. O FastAPI em `backend_assetto/` serve o frontend em `backend_assetto/public`, a API e o CMS. O painel fica em `/admin/` (fora da navegação pública). Prévia publicada: [assetto-three.vercel.app](https://assetto-three.vercel.app).

Stack, Make, CI e o mapa completo da API estão em [`backend_assetto/README.md`](backend_assetto/README.md).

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

O projeto Vercel usa `backend_assetto` como diretório raiz. `vercel.json` reescreve `/`, `/solucoes`, `/solucoes/{slug}` e `/admin` para o HTML do site. Os slugs de serviço aceitos em `app/main.py` e no rewrite são: `sites`, `sistemas`, `aplicativos`, `ia`, `automacao`, `integracoes`, `dados`, `cloud`, `consultoria`.

PostgreSQL entra por `DATABASE_URL` ou `POSTGRES_URL`. Saúde da aplicação: `GET /health` (não existe `/api/health`). Esse endpoint não consulta o banco.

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

O CTA principal é **Conversar pelo WhatsApp**. O telefone comercial válido salvo no painel (Comunicação → Canais de atendimento, via `PUT /api/site`) tem prioridade; sem número válido o frontend usa o destino provisório. **Outras opções de contato** reúne e-mail (`mailto:` a partir do painel) e Instagram. O Instagram só entra em `GET /api/site` quando `PUBLIC_INSTAGRAM_URL` é a URL HTTPS de um perfil `instagram.com`; sem isso, o diálogo mostra Instagram como “Em breve”.

Blog e newsletter continuam nas APIs e no painel, mas não aparecem na navegação nem nas chamadas públicas (`public/index.html`, filtro de `blog` em `public/site.js`).

## Armadilhas comuns

- **`ENVIRONMENT`**: o padrão em `Settings` é `production`. O `.env.example` é que define `development`.
- **`CORS_ORIGINS` vazio**: mesma origem. Se preenchido, origens HTTP(S) explícitas, sem caminho nem barra final (`app/config.py`).
- **`PUBLIC_INSTAGRAM_URL`**: lida em `app/config.py` e `app/routers/site.py`, ausente de `.env.example`.
- **CI**: `.github/workflows/ci.yml` roda ruff, mypy e pytest. Os testes JavaScript (`node --test tests/cms-renderer.test.cjs`) ficam só no ambiente local.
- **Agenda**: o booking não faz OAuth de calendário. `BOOKING_SCHEDULING_LINK` é opcional e volta no JSON da resposta.
- **E-mail**: `EMAIL_PROVIDER=console` registra o evento e deixa `notified=false`. Com Resend, o registro só é marcado como notificado se o envio for aceito.

Detalhes de endpoints, Make e qualidade: [`backend_assetto/README.md`](backend_assetto/README.md).
