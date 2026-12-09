# Encerramento técnico para aceitação final

Verificação de 9 de dezembro de 2026. Ambiente de aceite: [painel oficial](https://assetto-three.vercel.app/admin). Referência para reversão: commit `3752c275905fceef529f8fc5e5a8bd8607223456`, deployment `dpl_5CG3UmWBWfuNaTTNYNBMW1rHQvq5`. Se a promoção do deployment estiver indisponível no plano, reverta este fechamento na main e confirme o SHA do build servido.

| Pendência | Situação | Correção | Evidência | Dependência externa | Ação da equipe | Prioridade |
| --- | --- | --- | --- | --- | --- | --- |
| Grants do CMS | Revogados em produção após autorização específica | Removidas 48 concessões de `anon` e `authenticated` nas três tabelas | ACL efetiva, RLS, dados e APIs verificados em produção | Sessão administrativa para aceite de gravação | Entrar no painel oficial e salvar e reler um rascunho descartável | Alta |
| Convites | Chave elevada cadastrada em Production | Fluxo informa falha parcial de atribuição de papel | Metadados Vercel e controle de papel no backend | Sessão de owner e caixa interna | Validar convite e atribuição de papel no painel oficial | Alta |
| Recuperação | Código ajustado, aceite real pendente | Revogação global após a troca e retorno ao login | Testes de sucesso e falha do logout | Retorno, expiração e SMTP | Validar link válido, expirado e login com conta interna | Alta |
| Notificações | Variáveis cadastradas em Production | Valores padrão de remetente e destinatário atualizados | Metadados Vercel e configuração do backend | Teste do disparo automático | Gerar notificação de teste e confirmar chegada em caixa interna | Alta |
| Hospedagem comercial | Vercel com Supabase externo, referência Hobby | Alternativas e custos documentados | Auditoria anterior e regras do plano | Decisão comercial | Escolher plano adequado antes de uso comercial | Alta |
| Identidade | Suporte disponível e marca atual preservada | Campos mapeados | Editor de aparência, SEO e testes de referências de mídia | Arquivos oficiais | Aplicar na prévia e aprovar antes de publicar | Normal |

## Conferência final

Os achados da auditoria administrativa interativa e os testes correspondentes estão na [matriz de rastreabilidade A-01 a A-14](ADMIN_AUDIT_TRACEABILITY.md).

Validação no domínio [assettotech.com.br](https://assettotech.com.br). Os metadados da Vercel confirmaram as cinco variáveis de Auth e e-mail com escopo Production e um deploy ativo criado depois da última atualização dessas variáveis. A equipe informou que configurou Supabase Auth, SMTP e Resend e testou o envio e recebimento comercial. O envio automático do FastAPI, convites e recuperação aguardam aceite autenticado. O retorno padrão ainda é `https://assetto-three.vercel.app/admin`, pois `ADMIN_REDIRECT_URL` não estava cadastrada e a lista de retornos autorizados do Supabase não pôde ser lida nesta sessão.

A API pública confirmou a publicação de WhatsApp e Instagram pela equipe, mas retornava o endereço comercial antigo. A resposta pública corrige exclusivamente `contato@assetto.com.br` para `contato@assettotech.com.br`. Configurações no banco, históricos, rascunhos e outros endereços administrativos continuam disponíveis como cadastrados. Os padrões de notificações usam `no-reply@assettotech.com.br` como remetente. Canônicas, Open Graph, robots e sitemap usam o domínio institucional como origem padrão.

As variantes oficiais da marca não estavam disponíveis no repositório ou no Drive conectado. A marca publicada continua vigente. Quando estiverem acessíveis, selecione as variantes no editor de Identidade visual e a imagem social em SEO, usando a Biblioteca de mídia.

## Grants e RLS

Antes da revogação em produção (PostgreSQL 17.12), `public.managed_pages`, `public.media_images` e `public.site_content` tinham a mesma ACL direta. O outorgante `postgres` registrava SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER e MAINTAIN para si e para `anon`, `authenticated` e `service_role`, sem opção de repasse explícita nas entradas. Como proprietário, `postgres` tem a opção implícita de conceder privilégios. O catálogo inclui `MAINTAIN`, que ficou fora da consulta anterior. RLS está habilitada nas três tabelas, sem FORCE e sem políticas. `anon` e `authenticated` estão sujeitos à negativa padrão das operações sobre linhas. TRUNCATE e REFERENCES não passam pela RLS. [Privilégios do PostgreSQL](https://www.postgresql.org/docs/17/ddl-priv.html) · [RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)

Em 9 de dezembro de 2026, leituras de `/api/site` e `/api/cms/pages` no domínio oficial geraram incrementos nas consultas de `site_content` e `managed_pages` atribuídas a `postgres` em `pg_stat_statements`. O código usa a mesma sessão SQLAlchemy, configurada por `DATABASE_URL`, para as três tabelas. `postgres` é proprietário e tem BYPASSRLS. A revogação de `anon` e `authenticated` preserva o acesso usado pelo CMS. A consulta também confirmou ausência de grants de coluna, grants a PUBLIC e papéis herdados por `anon` ou `authenticated`. O teste anterior em PostgreSQL descartável cobriu concorrência de revisões, publicação, restauração e proteção de mídia após a revogação. Nesta revisão, a revogação e a reversão com MAINTAIN foram executadas em PostgreSQL 18.7 descartável. A comparação das entradas da ACL restaurada reproduziu as 96 entradas iniciais.

### Aplicação e reversão

1. Após autorização específica, abrir o SQL Editor do projeto Supabase de produção. Registrar a ACL via `pg_class.relacl` e `aclexplode`, bem como proprietário, RLS e políticas. Se a ACL divergir deste inventário, reavaliar os scripts antes de prosseguir.
2. Executar em uma única operação o [script de revogação](sql/assetto-cms-revoke-api-grants.sql). Confirmar que `anon` e `authenticated` perderam os oito privilégios nas três tabelas e que `postgres`, `service_role`, RLS e políticas mantiveram o estado inicial.
3. No domínio oficial, conferir `/api/site`, `/api/cms/pages`, login e leitura do editor. Com conta e dados descartáveis autorizados, salvar rascunho e confirmar a releitura no painel. Registrar o resultado sem publicar conteúdo de teste.
4. Se a checagem indicar regressão, executar como `postgres` o [script de reversão](sql/assetto-cms-restore-api-grants.sql), que repõe os 48 grants diretos observados, inclusive MAINTAIN. Repetir a comparação da ACL e as verificações do painel.

### Registro da execução em produção

Em 9 de dezembro de 2026, a revogação autorizada foi executada em uma transação no projeto Supabase `assetto` (`lylghepdaxowlvwrkrtv`), conectado ao FastAPI do domínio oficial. O deployment de referência antes da operação servia `16ef9d275d845e21c164766f42d546f94ffd079a`. As consultas do CMS e de conteúdo voltaram a identificar `postgres` por `pg_stat_statements`.

| Papel | Privilégios efetivos antes | Privilégios efetivos depois |
| --- | ---: | ---: |
| `anon` | 24 | 0 |
| `authenticated` | 24 | 0 |
| `postgres` | 24 | 24 |
| `service_role` | 24 | 24 |

O inventário anterior nesta seção registra os oito privilégios por tabela e papel. A ACL após a alteração contém exclusivamente as entradas esperadas de `postgres` e `service_role`, com proprietário `postgres`, RLS habilitada sem FORCE e zero políticas, como antes. Contagens e assinaturas das linhas das três tabelas coincidiram antes e depois, inclusive a linha de `managed_pages`. `/api/site`, `/api/cms/pages` e `/admin` retornaram 200 com corpos idênticos. Sem sessão, `/api/admin-auth/me`, `/api/cms/admin/pages`, `/api/cms/admin/images` e `/api/site/admin/channels` retornaram 401 com os mesmos corpos.

As verificações disponíveis não indicaram regressão. O aceite de leitura e gravação autenticadas pela interface ainda requer sessão administrativa autorizada. A equipe deve revisar a biblioteca, salvar e reler um rascunho descartável no painel oficial. A operação não alterou rascunhos.

## Convites e recuperação

### Registro anterior à configuração dos provedores

Em 9 de dezembro de 2026, o projeto Supabase oficial é `assetto` (`lylghepdaxowlvwrkrtv`). A Vercel confirma `assettotech.com.br` e `www.assettotech.com.br` como domínios verificados do deploy de produção `4a30dfef25d58f48f9879b47b23ca77ea8f64ca3`. O domínio raiz respondeu por HTTPS. O `www` redirecionou para o raiz com HTTP 308. O raiz e `assetto-three.vercel.app` serviram homepage, painel e APIs públicas com 200, e protegeram as APIs administrativas consultadas com 401.

O domínio dentro do app para retorno de Auth permanece `https://assetto-three.vercel.app/admin`. Para adotar o institucional no Auth, use `https://assettotech.com.br` como Site URL e adicione as URLs exatas `https://assettotech.com.br/admin` e `https://assetto-three.vercel.app/admin` à lista de retornos antes de definir `ADMIN_REDIRECT_URL=https://assettotech.com.br/admin` em Production. Use o domínio raiz, pois `www` redireciona. Confirme os templates de convite e de recuperação em Authentication → Emails. Preserve o link `{{ .ConfirmationURL }}` do Supabase que valida o token e efetua o retorno. Confira o prazo de expiração do OTP/link nas opções do provedor Email e registre a validade do JWT e os limites de duração e inatividade de sessão disponíveis em Authentication → Sessions.

O acesso atual permitiu conferir os metadados de Production, mas não as configurações privadas de Auth ou a conta Resend. Production continua com `SUPABASE_PUBLISHABLE_KEY` cadastrada e sem `SUPABASE_SECRET_KEY`, `EMAIL_PROVIDER`, `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` e `NOTIFY_TO_EMAIL`. O FastAPI permanece em modo console. A pesquisa pública dos nomes padrão `resend._domainkey.assettotech.com.br` e `send.assettotech.com.br` não retornou os registros SMTP consultados. Isso não confirma a existência da conta, domínios com outras configurações ou o status de verificação no Resend.

No **Resend → Domains**, a equipe deve abrir o domínio de envio e conferir se aparece como **Verified**. Se já estiver verificado, use um remetente aprovado desse domínio. Caso contrário, obtenha da tela de verificação os nomes, tipos, valores e prioridades exatos de DKIM e SPF do domínio de envio e encaminhe-os para aprovação específica antes de qualquer alteração DNS. Use o plano gratuito quando o volume couber na cota. As etapas abaixo descrevem o provisionamento. Depois de inserir a chave e os valores no painel dos provedores, faça o redeploy oficial e valide o SHA, as rotas públicas, as restrições de acesso e ambos os canais de e-mail com a equipe.

[URLs de retorno do Supabase](https://supabase.com/docs/guides/auth/redirect-urls) · [Templates de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates) · [Domínios no Resend](https://resend.com/docs/dashboard/domains/introduction)

1. Abra **Supabase → Project Settings → API Keys**. Use uma chave de servidor desse projeto, preferencialmente `sb_secret_…`, em **Vercel → Settings → Environment Variables → Production**, como `SUPABASE_SECRET_KEY` sensível. Faça redeploy após salvar. Production tem `SUPABASE_PUBLISHABLE_KEY` cadastrada, e a chave elevada está ausente nos metadados. A compatibilidade da credencial provisionada exige teste após configuração. Use os painéis para inserir segredos. [Chaves Supabase](https://supabase.com/docs/guides/api/api-keys)
2. Em **Authentication → URL Configuration**, confira a Site URL e inclua `https://assetto-three.vercel.app/admin` nas URLs permitidas. Esse é o padrão do backend. Confira nos templates de recuperação e convite o retorno autorizado, e nas configurações de Email e JWT registre a expiração efetiva dos links/OTP e dos tokens de acesso. [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls)
3. Em **Authentication → Emails → SMTP Settings**, configure remetente verificado e SMTP personalizado. Com Resend, use `smtp.resend.com`, porta 587 com STARTTLS, usuário `resend` e a credencial no campo de senha. O SMTP embutido restringe destinatários à equipe do projeto e tem cota baixa. [SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp) · [SMTP Resend](https://resend.com/docs/send-with-smtp)
4. Com caixa interna autorizada, um `owner` envia o convite e confere `app_metadata.assetto_role=admin` no Supabase. O backend impede convites por `admin` e acesso de contas sem papel aceito. Se o convite puder ter sido enviado sem atribuição de papel, verifique o registro antes de repetir.
5. Na recuperação, teste recebimento, retorno, link válido e expirado, senha nova e rejeição da anterior com uma conta de teste interna. O painel remove o token do fragmento antes de usá-lo e a API valida o Bearer e o papel antes de trocar a senha. A revogação global invalida tokens de renovação. JWTs já emitidos podem continuar válidos até expirar. O logout cotidiano usa escopo local. [Sessões Supabase](https://supabase.com/docs/guides/auth/sessions) · [Logout](https://supabase.com/docs/reference/javascript/auth-signout)

Na nova consulta aos metadados de Production, `SUPABASE_PUBLISHABLE_KEY` está cadastrada. `SUPABASE_SECRET_KEY`, `SUPABASE_URL` e `ADMIN_REDIRECT_URL` estão ausentes. O backend usa o projeto Supabase padrão e o retorno oficial descrito acima. As URLs permitidas, os templates, a expiração e o SMTP efetivos exigem conferência no painel Supabase. O conector disponível fornece acesso ao catálogo SQL e não expõe a configuração do Supabase Auth. Os testes anteriores de Auth usaram respostas simuladas.

## Notificações do FastAPI

SMTP do Supabase envia mensagens de autenticação. Notificações da aplicação usam outra configuração e operam em modo console por padrão. Vercel Production não tinha `EMAIL_PROVIDER`, `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` e `NOTIFY_TO_EMAIL`. Configure `EMAIL_PROVIDER=resend`, chave sensível, remetente verificado e uma caixa interna. Após redeploy, verifique gravação da solicitação, aceite pelo Resend e chegada à caixa. Resend Free oferece 100 e-mails/dia e 3.000/mês. Um remetente próprio pode exigir DNS, sujeito a autorização específica. [Resend Pricing](https://resend.com/pricing)

## Infraestrutura comercial

Estimativas mensais em USD, antes de impostos, câmbio, domínio e excedentes.

| Opção | Custo estimado | Impacto e esforço | Limites |
| --- | --- | --- | --- |
| Vercel Pro + Supabase | US$ 20 de base mais consumo | Baixo. Preserva build, routes, FastAPI, CMS, domínio e PostgreSQL | Hobby é restrito a uso pessoal e não comercial |
| Render + Supabase | US$ 0 para piloto ou US$ 7 no Starter | Médio. Hospedar o FastAPI e os estáticos juntos, com banco e Auth externos | Free suspende após 15 min e tem 750 horas/mês por workspace |
| Railway + Supabase | Hobby a partir de US$ 5 | Médio. Serviço Python com FastAPI e arquivos estáticos, banco e Auth externos | Cobrança por consumo quando excede o valor incluído |

[Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel Pricing](https://vercel.com/pricing) · [Render Pricing](https://render.com/pricing) · [Render Free](https://render.com/docs/free) · [Railway Pricing](https://railway.com/pricing)

O Supabase Free inclui 500 MB de banco e 5 GB de egress sem cache e pode pausar por inatividade. Render ou Railway podem executar `uvicorn app.main:app --host 0.0.0.0 --port $PORT` em `backend_assetto`. Uma mudança futura preserva dados e CMS se mantiver a conexão ao Supabase. Exige revalidar variáveis, URL de retorno, canônicas, sitemap e domínio antes de qualquer corte de DNS. [Supabase Pricing](https://supabase.com/pricing)

## Identidade visual

Aparência → Identidade visual dispõe de logotipo principal, cabeçalho, rodapé, login, painel e favicon. Em SEO a imagem de compartilhamento referencia a biblioteca. A equipe pode aplicar os arquivos oficiais na prévia e publicar após conferência.
