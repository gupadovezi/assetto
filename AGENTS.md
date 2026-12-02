# Desenvolvimento na ASSETTO

- Comece por `RETOMAR-ASSETTO.txt`, pelo README da área que será alterada e pelo estado do Git. Preserve mudanças locais e o histórico.
- Use HTML, CSS e JavaScript no frontend, Python 3.12, FastAPI, SQLAlchemy e Alembic no backend, além de Supabase/PostgreSQL, Supabase Auth, GitHub e Vercel. O projeto oficial publica a partir de `backend_assetto`. O orçamento de infraestrutura é R$ 0.
- Trate a administração como parte do produto. Usuários autorizados devem poder gerenciar conteúdo, configurações e operações pela interface, com controles adequados a cada papel e sem execução arbitrária de código.
- Separe conteúdo de código. Preserve dados legados, hashes e a precedência conteúdo semântico publicado → legado publicado → HTML. Mantenha rascunhos separados de publicações e preserve o backup local.
- Valide entradas e permissões no servidor. Preserve os papéis `owner` e `admin` e a restrição de convites ao `owner`. Proteja credenciais e dados pessoais. Alterações remotas em migrations, RLS, grants ou configurações sensíveis exigem autorização específica.
- Reutilize componentes e APIs existentes. Mantenha as alterações no escopo da etapa e documente decisões que afetem comportamento, dados ou operação.
- Rode Ruff, mypy, pytest e os testes JavaScript conforme o README do backend. Para mudanças de interface, verifique os fluxos afetados em múltiplos tamanhos e registre o que foi testado localmente e em produção.
- Antes de publicar, confira o commit ativo e o deployment de reversão. Depois, confira o SHA associado ao domínio oficial e faça testes de leitura.

Consulte [contexto do projeto](docs/PROJECT_CONTEXT.md) e [roadmap](docs/ROADMAP.md). Atualize o resumo de retomada ao final de cada etapa.
