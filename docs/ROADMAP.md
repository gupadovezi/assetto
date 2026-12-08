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
| 5.3.1 · Editor visual de conteúdo | Para revisão | Seleção contextual, propriedades tipadas, edição imediata em rascunho, desfazer, refazer, restauração e publicação explícita. |
| 5.3.2 · Aparência | Aguardando revisão da 5.3.1 | Propriedades tipadas e regras para página, seção, cards e botões. |
| 5.3.3 · Identidade visual global | Planejada | Hierarquia de padrões, estilos compartilhados e substituições individuais. |
| 5.3.4 · Imagens | Planejada | Integração com mídia, edição de imagem, logotipos, fundos e atributos responsivos. |
| 5.4 · Estrutura | Planejada | Visibilidade, ordenação permitida e estrutura das páginas. |
| 6 · Histórico | Planejada | Recuperação de versões e proteção contra edições concorrentes. |
| Biblioteca de mídia | Pendente | Catálogo, reutilização e privacidade de mídia. |
| 7 · Canais de comunicação | Pendente | Administração de canais, destinos e mensagens. |
| 8 · Blog, Cases e SEO | Pendente | Evoluir as telas de Blog e Cases existentes e editar metadados de SEO. |
| 9 · Validação final | Pendente | Confirmar RLS e grants, executar testes em PostgreSQL descartável e auditar autenticação e CI. |
| 10 · Evolução das páginas internas | Pendente | Evolução visual e de conteúdo após revisão da homepage e das interações. |

Pendências técnicas: cinco erros de tipagem em arquivos de teste em `mypy .`, revisão de RLS e grants, testes com PostgreSQL descartável, configuração de `SUPABASE_SECRET_KEY` para convites, recuperação de senha, SMTP, auditoria completa de acessibilidade, Core Web Vitals, número comercial definitivo e Instagram institucional. O login real confirmado pela equipe não substitui a auditoria. A CI mantém `mypy app`.

## Requisitos aprovados para as próximas subetapas

- **5.3.2:** seletor de cor com área bidimensional e faixa de matiz, entrada de HEX, RGB e formatos suportados, transparência, gradientes livres com posições e direção e paleta institucional complementar. Fundos de página e seção, cores de texto, tipografia, tamanho, peso, bordas, arredondamento, sombras, espaçamento e personalização de cards e botões. Biblioteca pesquisável de ícones com cor, tamanho e espessura quando aplicável. Usar propriedades estruturadas e validadas. Prever parâmetros de ativação, velocidade, intensidade, cores e movimento reduzido apenas onde a animação os suporta.
- **5.3.3:** cores e tipografia globais, logotipo, plano de fundo e estilos compartilhados. Preservar a identidade atual como padrão, distinguir escopo global e individual, aplicar herança e permitir restaurar propriedades individuais.
- **5.3.4:** reutilizar upload privado e mídia existentes para substituir imagens, logotipos e fundos. Prever seleção de mídia, recorte, proporção, dimensões, ponto focal, posição, preenchimento, opacidade, arredondamento, texto alternativo e atributos responsivos. A biblioteca completa continua em uma etapa própria.
