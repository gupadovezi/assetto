# Assetto Backend

API do site institucional da ASSETTO, com CMS de páginas, Blog e Cases, captura de contatos, newsletter e agendamentos.

## Stack

FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL. O projeto requer Python 3.12.x. Os testes de API usam SQLite em memória.

## Rodando localmente

Com Docker (recomendado):

```bash
cd backend_assetto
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
definir a senha pela primeira vez. A chave `ADMIN_API_KEY` é opcional para
chamadas locais à API. Só funciona em `ENVIRONMENT=development`, fora da Vercel,
com pelo menos 32 caracteres e sem o valor de exemplo antigo. O login do painel
continua usando Supabase Auth.

Para produção, configure um PostgreSQL persistente com `DATABASE_URL`, aplique
`alembic upgrade head` no ambiente autorizado. O padrão de `ENVIRONMENT` é
`production`. Para usar o frontend separado, configure o proxy do host de frontend
para encaminhar `/api/*` à API. Se acessar a API em outra origem diretamente,
defina a URL pública HTTPS da API na meta tag `assetto-api` de `public/site-shell.html` e
`public/admin/index.html`. Informe origens HTTP(S) explícitas em `CORS_ORIGINS`,
separadas por vírgulas e sem caminho ou barra final. Na mesma origem, deixe a lista vazia.
Na Vercel, use `backend_assetto` como diretório raiz do projeto FastAPI.
O frontend pode encaminhar `/api/:path*` para a origem desse projeto.

O e-mail exibido no site é editável no painel. O destinatário das notificações
é definido por `NOTIFY_TO_EMAIL` no servidor.

### Piloto do CMS

Em uma instância local com banco descartável e Supabase Auth de teste configurado,
abra `/admin/#inicio`, entre com uma conta administrativa de teste e selecione
**Usar o layout original do site** se a página usar blocos. A seção
**Banner principal** salva alterações como rascunho. Abra a home em outra aba
para verificar que a mudança aparece somente após **Publicar página**.

O [schema do banner](app/services/cms_content.py), servido por `GET /api/cms/schema`,
contém as chaves, os
limites, os destinos permitidos e os aliases legados conhecidos. A API valida
e acrescenta `semantic_content` ao JSON existente da página `inicio`.
Na leitura pública, valores semânticos publicados têm precedência sobre os
hashes publicados. O HTML original fornece o fallback. A chave
`layout_enabled` registra a escolha de layout sem descartar os textos legados.

Valores sem correspondência ficam no JSON original. Na home, o editor informa
quando encontra hashes sem campo no HTML atual. Para investigar um caso,
compare o hash e a ocorrência com a versão histórica do HTML. Preserve o
valor bruto até confirmar o destino. O backup local do rascunho é recuperado
pelo fluxo existente, na mesma conta, navegador e origem.

Os testes JavaScript do renderizador rodam com `node --test tests/cms-renderer.test.cjs`.
RLS, grants, login com Supabase real e a execução do workflow no GitHub
continuam pendentes de verificação autorizada.

Sem Docker:

```bash
cd backend_assetto
cp .env.example .env    # ajuste DATABASE_URL para um Postgres local
python -m venv .venv && source .venv/bin/activate
make install
make migrate
make dev
```

## Testes e qualidade

No Windows, instale Python 3.12 pelo [gerenciador oficial](https://www.python.org/downloads/windows/).
Com o gerenciador instalado, execute em PowerShell a partir da raiz do repositório.

```powershell
py install 3.12
Set-Location backend_assetto
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
$env:DATABASE_URL = 'sqlite:///:memory:'
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe -m mypy app
.\.venv\Scripts\python.exe -m pytest
```

Use um terminal separado para rodar a aplicação com um PostgreSQL local.
Os checks acima dispensam Make, Docker, WSL e credenciais remotas.

```bash
make check     # ruff + mypy + pytest
make test      # só os testes
make lint
make format
```

O workflow na raiz, `.github/workflows/ci.yml`, roda os mesmos checks em push e
pull request que alterem `backend_assetto/` ou o próprio workflow.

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

Em produção, endpoints administrativos exigem `Authorization: Bearer <token>`
de uma conta Supabase com papel administrativo.

## Decisões de escopo

- **Booking sem OAuth de calendário**: o CTA "Agendar conversa" do mockup não expõe um seletor de horário — o endpoint captura o lead qualificado (nome/e-mail/horário preferido) e opcionalmente retorna um `scheduling_link` (ex: Cal.com) via `BOOKING_SCHEDULING_LINK`, se configurado. Se o frontend evoluir para um embed de calendário, plugue a integração real em `app/services/booking.py`.
- **E-mail no modo console**: grava um evento genérico e mantém a solicitação como não notificada. Com `EMAIL_PROVIDER=resend`, o registro só é marcado como notificado se o provedor aceitar o envio.
