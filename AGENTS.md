# Desenvolvimento na ASSETTO

- A Etapa 4.1 foi aprovada visualmente. Preserve os padrões públicos e use o próprio renderizador no editor. Registre somente seções reais e valide no servidor a ordem e a visibilidade permitidas.
- Preserve snapshots separados da versão publicada e controle as escritas do editor por revisão. O histórico privado retém até 20 registros por escopo e protege as referências de mídia ainda restauráveis.
- Mídia usa IDs tipados em vez de caminhos fornecidos pelo usuário. Valide formato e integridade, mantenha os arquivos privados até existir referência publicada e cheque todas as referências antes de excluir. Use o checklist consolidado em `docs/ADMIN_ACCEPTANCE_CHECKLIST.md`.
- Armazene aparência como propriedades tipadas e registre alvos estáveis. Preserve a precedência original → identidade publicada → personalização individual publicada. No modo Rascunho, use os valores do CMS ou do backup local. SVGs editáveis vêm do catálogo Lucide local.
- Registre propriedades contextuais por escopo, chave semântica e tipo validado no servidor. O iframe recebe dados pelo canal privado e aplica texto e destinos permitidos. O token permanece no painel. Preserve o rascunho antes de qualquer publicação.
- Mantenha os canais comerciais em Comunicação → Canais de atendimento. Publicação substitui os valores legados para os canais gerenciados. Alterações em rascunho e desativações explícitas não devem vazar por fallback.

- Comece por `RETOMAR-ASSETTO.txt`, pelo README da área que será alterada e pelo estado do Git. Preserve mudanças locais e o histórico.
- Use HTML, CSS e JavaScript no frontend, Python 3.12, FastAPI, SQLAlchemy e Alembic no backend, além de Supabase/PostgreSQL, Supabase Auth, GitHub e Vercel. O projeto oficial publica a partir de `backend_assetto`. O orçamento de infraestrutura é R$ 0.
- Mantenha completo o painel da ASSETTO, com controles adequados a cada papel e sem execução arbitrária de código. Para clientes, autonomia administrativa é opcional e depende de necessidade, escopo e orçamento.
- Posicione a ASSETTO como empresa de soluções tecnológicas. Use copy original, humana e precisa, sem números, clientes, resultados ou garantias fictícios. Preserve a privacidade dos fundadores. Priorize os canais de contato diretos configurados.
- Use o frontend original como referência visual. Prefira animações leves e intencionais com alternativa para movimento reduzido e interação por teclado ou toque. A reformulação pública antecede a evolução do editor visual.
- Cada página pública deve ter copy específica, composição própria e gráficos que expliquem seu conteúdo. Compartilhe componentes e padrões técnicos e preserve acessibilidade, desempenho, responsividade e preparação para o CMS. Consistência visual não significa repetição. Cada interação tem uma intenção.
- Distribua argumentos comerciais e demonstrações ao longo das páginas. Use exemplos conceituais identificados, benefícios verificáveis e textos claros para públicos técnicos e não técnicos. Registre publicação e aprovação visual separadamente.
- Separe conteúdo de código. Preserve dados legados, hashes e a precedência conteúdo semântico publicado → legado publicado → HTML. Mantenha rascunhos separados de publicações e preserve o backup local.
- Valide entradas e permissões no servidor. Preserve os papéis `owner` e `admin` e a restrição de convites ao `owner`. Proteja credenciais e dados pessoais. Alterações remotas em migrations, RLS, grants ou configurações sensíveis exigem autorização específica.
- Reutilize componentes e APIs existentes. Mantenha as alterações no escopo da etapa e documente decisões que afetem comportamento, dados ou operação.
- Rode Ruff, mypy, pytest e os testes JavaScript conforme o README do backend. Para mudanças de interface, verifique os fluxos afetados em múltiplos tamanhos e registre o que foi testado localmente e em produção.
- Antes de publicar, confira o commit ativo e o deployment de reversão. Depois, confira o SHA associado ao domínio oficial e faça testes de leitura.

Consulte [contexto do projeto](docs/PROJECT_CONTEXT.md), [marca e copy](docs/BRAND_AND_COPY.md) e [roadmap](docs/ROADMAP.md). Atualize o resumo de retomada ao final de cada etapa.

- Use somente metadados publicados no HTML, no sitemap e nas imagens sociais. Preserve os slugs existentes. Atualize a marca com os arquivos oficiais na Identidade visual.

- Na auditoria, use PostgreSQL descartável no loopback e nunca execute testes de escrita contra produção. Verifique CI, dependências e deploy separadamente. Registre as limitações de conta real, configuração externa e acessibilidade manual.
