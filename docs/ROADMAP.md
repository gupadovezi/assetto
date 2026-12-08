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
| 5.2 · Prévia real e responsiva | Para revisão | Onze páginas com o renderizador público, modos desktop, tablet e celular, escala, expansão, navegação por seção e rascunho isolado. |
| 5.2.1 · Cobertura da prévia e canais comerciais | Para revisão | Componentes compartilhados, páginas existentes e administração dos quatro canais com rascunho e publicação. |
| 5.3 · Edição visual integrada | Aguardando revisão da 5.2.1 | Seleção contextual na página e expansão incremental dos vínculos semânticos. |
| Evolução do editor | Planejada | Seleção visual, visibilidade, ordenação permitida, histórico e proteção contra edições concorrentes. |
| 6 · Biblioteca de mídia | Pendente | Catálogo, reutilização e privacidade de mídia. |
| 7 · Canais de comunicação | Pendente | Administração de canais, destinos e mensagens. |
| 8 · Blog, Cases e SEO | Pendente | Evoluir as telas de Blog e Cases existentes e editar metadados de SEO. |
| 9 · Validação final | Pendente | Confirmar RLS e grants, executar testes em PostgreSQL descartável e auditar autenticação e CI. |
| 10 · Evolução das páginas internas | Pendente | Evolução visual e de conteúdo após revisão da homepage e das interações. |

Pendências técnicas: cinco erros de tipagem em arquivos de teste em `mypy .`, revisão de RLS e grants, testes com PostgreSQL descartável, configuração de `SUPABASE_SECRET_KEY` para convites, recuperação de senha, SMTP, auditoria completa de acessibilidade, Core Web Vitals, número comercial definitivo e Instagram institucional. O login real confirmado pela equipe não substitui a auditoria. A CI mantém `mypy app`.
