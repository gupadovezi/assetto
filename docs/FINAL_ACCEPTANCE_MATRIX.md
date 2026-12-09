# Encerramento técnico para aceitação final

Verificação de 9 de dezembro de 2026. Ambiente de aceite: [painel oficial](https://assetto-three.vercel.app/admin). Referência para reversão: commit `3752c275905fceef529f8fc5e5a8bd8607223456`, deployment `dpl_5CG3UmWBWfuNaTTNYNBMW1rHQvq5`. Se a promoção do deployment estiver indisponível no plano, reverta este fechamento na main e confirme o SHA do build servido.

| Pendência | Situação | Correção | Evidência | Dependência externa | Ação da equipe | Prioridade |
| --- | --- | --- | --- | --- | --- | --- |
| Grants do CMS | Excesso em três tabelas | SQL de revogação e reversão | ACL, RLS e fluxo do CMS validados em PostgreSQL descartável | Autorização para produção | Conferir papel do backend e autorizar execução | Alta |
| Convites | Chave elevada ausente em Production | Fluxo informa falha parcial de atribuição de papel | Metadados Vercel e controle de papel no backend | Chave, retorno e SMTP | Provisionar a chave, configurar Auth e testar como owner com caixa interna | Alta |
| Recuperação | Código ajustado, aceite real pendente | Revogação global após a troca e retorno ao login | Testes de sucesso e falha do logout | Retorno, expiração e SMTP | Validar link válido, expirado e login com conta interna | Alta |
| Notificações | Padrão console | Configuração existente documentada | Metadados Vercel e configuração do backend | Provedor e remetente | Configurar Resend e confirmar chegada em caixa interna | Alta |
| Hospedagem comercial | Vercel com Supabase externo, referência Hobby | Alternativas e custos documentados | Auditoria anterior e regras do plano | Decisão comercial | Escolher plano adequado antes de uso comercial | Alta |
| Identidade | Suporte disponível e marca atual preservada | Campos mapeados | Editor de aparência, SEO e testes de referências de mídia | Arquivos oficiais | Aplicar na prévia e aprovar antes de publicar | Normal |

## Grants e RLS

Em produção, `public.managed_pages`, `public.media_images` e `public.site_content` têm a mesma ACL. `anon`, `authenticated` e `service_role` recebem diretamente SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES e TRIGGER, sem opção de repasse. O proprietário `postgres` tem os sete com opção de repasse. As três tabelas têm RLS ativa, sem FORCE e sem políticas. A RLS nega acesso às linhas de papéis sujeitos à política padrão, mas TRUNCATE e REFERENCES são operações fora da RLS. A ACL amplia a exposição via conexões capazes de executá-las ou se forem adicionadas políticas no futuro. [PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)

O FastAPI conecta via SQLAlchemy e `DATABASE_URL`. Precisa ler e persistir páginas, ler, inserir e excluir registros de mídia e ler, inserir e atualizar conteúdo do site. Para essas tabelas, o CMS não depende de grants a `anon` ou `authenticated`. A proposta preserva proprietário, `service_role` e RLS. Após autorização específica, conferir papel efetivo do backend e ACL vigente, executar [revogação](sql/assetto-cms-revoke-api-grants.sql) e validar login, leitura pública e escrita controlada no CMS. Se necessário, executar [reversão](sql/assetto-cms-restore-api-grants.sql), que repõe os 42 grants verificados. Foram verificadas ACL inicial, revogação e restauração em PostgreSQL 18.7 local, além do teste de concorrência de revisões, publicação, restauração e proteção de mídia após revogar. Produção foi consultada em leitura.

## Convites e recuperação

1. Abra **Supabase → Project Settings → API Keys**. Use uma chave de servidor desse projeto, preferencialmente `sb_secret_…`, em **Vercel → Settings → Environment Variables → Production**, como `SUPABASE_SECRET_KEY` sensível. Faça redeploy após salvar. Production tem `SUPABASE_PUBLISHABLE_KEY` cadastrada, e a chave elevada está ausente nos metadados. A compatibilidade da credencial provisionada exige teste após configuração. Use os painéis para inserir segredos. [Chaves Supabase](https://supabase.com/docs/guides/api/api-keys)
2. Em **Authentication → URL Configuration**, confira a Site URL e inclua `https://assetto-three.vercel.app/admin` nas URLs permitidas. Esse é o padrão do backend. Confira nos templates de recuperação e convite o retorno autorizado, e nas configurações de Email e JWT registre a expiração efetiva dos links/OTP e dos tokens de acesso. [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls)
3. Em **Authentication → Emails → SMTP Settings**, configure remetente verificado e SMTP personalizado. Com Resend, use `smtp.resend.com`, porta 587 com STARTTLS, usuário `resend` e a credencial no campo de senha. O SMTP embutido restringe destinatários à equipe do projeto e tem cota baixa. [SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp) · [SMTP Resend](https://resend.com/docs/send-with-smtp)
4. Com caixa interna autorizada, um `owner` envia o convite e confere `app_metadata.assetto_role=admin` no Supabase. O backend impede convites por `admin` e acesso de contas sem papel aceito. Se o convite puder ter sido enviado sem atribuição de papel, verifique o registro antes de repetir.
5. Na recuperação, teste recebimento, retorno, link válido e expirado, senha nova e rejeição da anterior com uma conta de teste interna. O painel remove o token do fragmento antes de usá-lo e a API valida o Bearer e o papel antes de trocar a senha. A revogação global invalida tokens de renovação. JWTs já emitidos podem continuar válidos até expirar. O logout cotidiano usa escopo local. [Sessões Supabase](https://supabase.com/docs/guides/auth/sessions) · [Logout](https://supabase.com/docs/reference/javascript/auth-signout)

As URLs permitidas, os templates, a expiração e o SMTP efetivos exigem conferência no painel Supabase. Os testes de Auth usaram respostas simuladas.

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
