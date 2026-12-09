# Roadmap

| Etapa | Estado | Escopo e validação |
| --- | --- | --- |
| 0 · Auditoria técnica | Concluída | Identificação por hashes, concorrência, mídia, autenticação, logs e configuração de segurança. |
| 1 · Ambiente, testes e segurança | Implementada na `main` | Python 3.12, CI, proteções administrativas, CORS e revisão de logs. |
| 2 · Fundação do CMS | Implementada na `main` | Schema semântico, legado preservado, rascunhos e publicação. O build corrigido de `1f9ad63` ficou pronto na Vercel. |
| 3 · Design administrativo | Implementada | Identidade ardósia, navegação responsiva, visão geral com dados do CMS e organização dos campos do banner. A situação do domínio oficial está registrada em `RETOMAR-ASSETTO.txt`. |
| 4 · Experiência pública e homepage | Publicada e aprovada | Posicionamento, sete seções, nove serviços, motion leve e compatibilidade com o CMS. |
| 4.1 · Navegação, catálogo e serviços | Aprovada visualmente | Site público congelado durante a etapa administrativa. |
| 5.1 · Autenticação e organização administrativa | Publicada, login real confirmado pela equipe | Inventário em ordem de renderização, campos semânticos e legados, navegação por página e estados de rascunho e publicação. O diagnóstico está em `RETOMAR-ASSETTO.txt`. |
| 5.2 · Prévia real e responsiva | Aprovada | Onze páginas com o renderizador público, modos desktop, tablet e celular, escala, expansão, navegação por seção e rascunho isolado. |
| 5.2.1 · Cobertura da prévia e canais comerciais | Aprovada | Componentes compartilhados, páginas existentes e administração dos quatro canais com rascunho e publicação. |
| 5.3.1 · Editor visual de conteúdo | Publicada | Seleção contextual, propriedades tipadas, edição imediata em rascunho, desfazer, refazer, restauração e publicação explícita. |
| 5.3.2 · Aparência | Implementada e validada | Seletor completo de cores, gradientes, catálogo Lucide, tipografia e controles de superfícies, layout e efeitos compatíveis. |
| 5.3.3 · Identidade visual global | Implementada e validada | Paleta, fundo, tipografia e padrões de títulos, cards e botões com herança e restauração. |
| 5.3.4 · Imagens | Implementada e validada | Mídia no editor integrado, recortes não destrutivos, ponto focal, fundos, marcas e favicon. |
| 5.4 · Estrutura | Implementada | Ordem e visibilidade de seções compatíveis e de blocos gerenciados, com prévia privada. |
| 6 · Histórico | Implementada | Revisão de publicação, histórico privado, comparação, restauração, auditoria e controle otimista. |
| 8 · Biblioteca de mídia | Implementada e validada | Grade e lista, upload, organização, deduplicação, miniaturas, privacidade, referências e remoção segura. |
| 7 · Canais de comunicação | Próxima etapa | Evoluir canais, destinos e mensagens sobre o fluxo versionado existente. |
| Blog, Cases e SEO | Pendente | As capas podem usar a biblioteca. Evolução das telas e metadados de SEO seguem no escopo anterior. |
| 9 · Validação final | Pendente | Confirmar RLS e grants, executar testes em PostgreSQL descartável e auditar autenticação e CI. |
| 10 · Evolução das páginas internas | Pendente | Evolução visual e de conteúdo após revisão da homepage e das interações. |

Pendências técnicas: cinco erros de tipagem em arquivos de teste em `mypy .`, revisão de RLS e grants, testes com PostgreSQL descartável, configuração de `SUPABASE_SECRET_KEY` para convites, recuperação de senha, SMTP, auditoria completa de acessibilidade, Core Web Vitals, número comercial definitivo e Instagram institucional. O login real confirmado pela equipe não substitui a auditoria. A CI mantém `mypy app`.

## Requisitos aprovados para as próximas subetapas

- **7:** evoluir os canais preservando o fluxo versionado e acrescentar cenários ao checklist consolidado em `docs/ADMIN_ACCEPTANCE_CHECKLIST.md`.
