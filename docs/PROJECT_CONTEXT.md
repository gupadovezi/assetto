# Contexto da ASSETTO

A ASSETTO é uma empresa de engenharia de software, IA e inovação fundada por Isabelle e Gustavo. Ambos atuam com engenharia de software, inteligência artificial e desenvolvimento mobile. **We build intelligent systems.**

A empresa está em desenvolvimento e testes antes do lançamento comercial. Atende pessoas físicas, pequenos negócios, startups e empresas de médio e grande porte. Os serviços incluem sites, landing pages, aplicativos, sistemas sob medida, agentes de IA, Machine Learning, automações, engenharia e análise de dados, APIs, integrações, cloud e consultoria tecnológica.

O site demonstra a qualidade do trabalho da empresa por meio de uma experiência profissional, sofisticada e tecnicamente cuidada. A operação usa o projeto Vercel `assetto`, com raiz `backend_assetto`, PostgreSQL no Supabase e orçamento de R$ 0. O painel fica em [`/admin`](https://assetto-three.vercel.app/admin).

## Administração e publicação

Usuários autorizados devem poder administrar conteúdo, configurações e operações pela interface. Proteja permissões e dados, favoreça componentes reutilizáveis e mantenha rascunhos e publicação explícita. Histórico e tratamento de edições concorrentes fazem parte da evolução planejada.

O banner principal utiliza 12 chaves `home.hero.*`. O contrato é servido por `GET /api/cms/schema` a partir do FastAPI. O conteúdo semântico e os hashes existentes convivem no JSON de páginas gerenciadas. Na leitura pública, aplica-se a precedência semântico publicado → legado publicado → HTML original.

## Identidade visual

O site público usa azul quase preto, roxo, ciano, gradientes e animações. O painel utiliza Sora nos títulos, fonte de sistema nos demais textos e paleta própria de azul ardósia.

| Uso | Cor |
| --- | --- |
| Fundo | `#253B58` |
| Navegação | `#1C304A` |
| Superfícies | `#354E6C` |
| Bordas | `#45617F` |
| Ações | `#60A5FA` |
| Texto principal | `#EAF1FA` |
| Texto secundário | `#C6D6EA` |
| Seleção | `#405D80` |

A futura prévia usará o renderizador real do site para reproduzir cores, tipografia, imagens e animações.

## Comunicação comercial

Priorize WhatsApp, Instagram e e-mail comercial. LinkedIn pode complementar esses canais. Planeje administração de número, mensagens gerais e por serviço, perfis, destinos dos botões e ativação dos canais. Formulários são alternativas. Preserve os dados e fluxos existentes durante a revisão. CRM e chat interno ficam fora desta fase.
