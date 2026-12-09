# Contexto da ASSETTO

A ASSETTO é uma empresa de soluções tecnológicas, engenharia de software e inteligência artificial. Design e animação demonstram a qualidade da engenharia e o cuidado com a experiência. **We build intelligent systems.**

A empresa está em desenvolvimento e testes antes do lançamento comercial. Atende pessoas físicas, pequenos negócios, startups e empresas de médio e grande porte. Os serviços incluem sites, landing pages, aplicativos, sistemas sob medida, agentes de IA, Machine Learning, automações, engenharia e análise de dados, APIs, integrações, cloud e consultoria tecnológica.

O site demonstra a qualidade do trabalho da empresa por meio de uma experiência profissional, sofisticada e tecnicamente cuidada. A operação usa o projeto Vercel `assetto`, com raiz `backend_assetto`, PostgreSQL no Supabase e orçamento de R$ 0. O painel fica em [`/admin`](https://assetto-three.vercel.app/admin).

## Administração e publicação

Nos projetos para clientes, a autonomia administrativa é opcional e depende de escopo, objetivos e investimento. **A complexidade é uma escolha de projeto. A qualidade, não.** O painel da própria ASSETTO continua completo. Proteja permissões e dados, favoreça componentes reutilizáveis e mantenha rascunhos e publicação explícita.

O banner principal utiliza 12 chaves `home.hero.*`. O contrato é servido por `GET /api/cms/schema` a partir do FastAPI. O conteúdo semântico e os hashes existentes convivem no JSON de páginas gerenciadas. Na leitura pública, aplica-se a precedência semântico publicado → legado publicado → HTML original.

A homepage da Etapa 4 usa o HTML como fonte dos textos padrão. Os padrões do banner ficam espelhados no contrato do editor e são verificados por teste. As sete seções têm identificadores estáveis `data-cms-section`. Só o banner participa do editor de layout da homepage nesta etapa. Dados legados sem correspondência continuam armazenados. Se houver um banner publicado, seus valores continuam prevalecendo e devem ser revisados individualmente no painel antes de uma publicação explícita. Se a home publicada escolher blocos, `#inicio` conserva essa escolha e os links diretos para as seções continuam acessíveis.

## Identidade visual

O frontend original é referência criativa. O site público usa azul profundo, roxo, azul, ciano, Sora, IBM Plex Sans e JetBrains Mono. Interações leves e intencionais respeitam teclado, toque e preferência por movimento reduzido. O painel utiliza Sora nos títulos, fonte de sistema nos demais textos e paleta própria de azul ardósia.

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

A nova homepage vem antes do editor visual. A futura prévia usará o renderizador real do site nos modos desktop, tablet e celular, com edição por seção, controles de visibilidade, ordenação quando aplicável, histórico e prevenção de conflitos.

## Comunicação comercial

Use **Conversar pelo WhatsApp** como ação principal quando o canal estiver ativo. A confirmação antecede sua abertura em outra aba com mensagem contextual. **Outras opções de contato** reúne e-mail e Instagram conforme a publicação em **Comunicação → Canais de atendimento**. O e-mail abre diretamente com `mailto:`. O Instagram ativo sem perfil exibe **Em breve**. Os modais e formulários internos oferecem Voltar, X e Escape com restauração de foco e rolagem.

A apresentação institucional usa a [copy aprovada](BRAND_AND_COPY.md). Preserve a privacidade dos fundadores e use apenas dados e resultados verificáveis.

## Navegação e catálogo

A direção visual, comercial e narrativa da homepage da Etapa 4 foi aprovada. A Etapa 4.1 equilibra o tratamento dos quatro princípios e reúne as nove categorias no mega menu e em `/solucoes`. O cabeçalho permanece horizontal no desktop. O painel usa três colunas no desktop, duas no tablet e uma no celular, com rolagem natural quando necessário.

O catálogo em `public/content.js` reúne os dados usados pela homepage, pelo menu, pelo catálogo geral e pela ordem dos serviços no painel. Os destinos individuais seguem `/solucoes/{slug}`. Os endereços anteriores `/#servicos/{slug}` usam o mesmo roteamento. As páginas carregam a copy e as demonstrações do serviço sob demanda, com identificadores baseados nos slugs e contato contextual por e-mail e WhatsApp configurado. O site mantém as publicações do CMS como prioridade, inclusive o layout legado de IA. Os rascunhos continuam privados.

As nove páginas individuais e os refinamentos da Etapa 4.1 foram aprovados visualmente pela equipe. Homepage, navegação, catálogo, serviços e contatos públicos ficam congelados durante a organização do painel. O histórico da copy, os demos conceituais e os destinos estão em [marca e copy](BRAND_AND_COPY.md).

Blog e newsletter ficam fora da navegação e das chamadas públicas durante a preparação comercial. Os registros e as APIs permanecem disponíveis para uso futuro.

## Organização do editor administrativo

O menu reúne Dashboard, Site e conteúdo, Comunicação e Configurações. Página inicial, catálogo, nove serviços e componentes compartilhados têm inventários por seção. O inventário dos serviços segue as duas sequências do renderizador público. Publicar um registro do CMS para um serviço continua substituindo a versão padrão desse serviço.

O editor mantém as 12 chaves semânticas do banner, os textos vinculados por hashes legados e os blocos já disponíveis. O catálogo e a maior parte das seções da homepage e dos serviços são mantidos no código. Cabeçalho, rodapé e layout histórico de IA conservam os campos legados já disponíveis. Os canais comerciais usam a fonte de configuração existente. Blog, Cases e as APIs de newsletter e agendamento foram preservados.

A sessão administrativa usa token em memória, com validação pelo servidor e nova entrada após expiração ou recarga. O serviço valida os papéis em `app_metadata`. O convite é exclusivo de `owner`. A equipe confirmou acesso com conta real após a reativação do Supabase original.

### Prévia real e responsiva

O painel abre o mesmo documento e renderizadores públicos em um iframe com origem opaca. O documento da prévia contém somente os arquivos públicos e o adaptador do iframe. O adaptador abre um canal privado com a janela do painel, vinculado à instância do iframe. A política da prévia proíbe conexões diretas à API, envio de formulários e enquadramento por outra origem. O painel conserva o token e valida sessão e papel antes de transferir o rascunho selecionado. Imagens de rascunho são lidas pela API administrativa, enquanto o endpoint público exige referência em uma publicação vigente.

As prévias têm modos de 1440, 768 e 390 px. A escala atua sobre a apresentação sem alterar a largura do iframe. O painel oferece expansão com saída por Escape e navegação por seção usando identificadores estáveis. Versões gerenciadas pelo CMS podem apresentar uma estrutura diferente da versão padrão. O painel informa se uma seção está ausente na versão escolhida. Rascunhos locais entram na prévia ao escolher Rascunho ou usar Atualizar prévia. A ação de publicar continua separada.

A Etapa 5.2.1 acrescenta cabeçalho e mega menu, rodapé, Sobre nós, Setores, Contato, Agendamento, listagens de Blog e Cases, e páginas já salvas no CMS. O iframe usa os renderizadores existentes. Blog e newsletter continuam fora da navegação pública. As prévias de Blog e Cases mostram as listagens com itens publicados. Edição de artigo, inscrições de newsletter e uma página ainda sem endereço salvo ficam fora da cobertura atual.

### Configuração dos canais comerciais

O painel usa Comunicação → Canais de atendimento para WhatsApp, e-mail, Instagram e formulário. Os campos configuráveis e os estados de atividade são gravados separadamente como rascunho e publicação em um registro reservado de `managed_pages`. O registro fica fora das listagens do CMS e não exige migration. A API pública fornece somente a projeção publicada e exclui o destinatário interno de notificações.

A publicação central tem precedência sobre e-mail e telefone legados, a variável de Instagram e os valores padrão. Antes da primeira publicação, esses valores existentes continuam vigentes, inclusive o WhatsApp provisório na ausência de cadastro. Uma desativação publicada prevalece sobre qualquer fallback. A nova configuração entra em uso nas novas leituras do site. O WhatsApp tem mensagem padrão e mensagens opcionais por serviço, com o marcador literal `{servico}` para preservar o contexto. O encaminhamento de solicitações usa o provedor de notificações existente quando configurado.

A prévia em modo Rascunho aplica os canais salvos após validar a sessão administrativa. Conferir destinos mostra URLs e estados, e os controles comerciais da prévia continuam dentro do iframe.

### Editor visual integrado

O modo Visualizar preserva as interações da prévia. O modo Editar abre o rascunho autenticado e seleciona propriedades registradas por escopo de página, identificador e tipo. O painel contextual reconhece nós de texto, links permitidos e campos canônicos de blocos. A seleção pelo alvo mais interno evita substituir o restante de um card ou de um título composto. O painel agrupa os trechos no caso de um título com vários campos.

O schema mantém as 12 chaves do banner e declara os novos campos em uma lista por página. O CMS guarda os novos valores na mesma publicação e rascunho em `managed_pages`. Edições em uma página padrão preservam o renderizador original e aplicam apenas as propriedades publicadas. Para a homepage, as chaves do banner permanecem em `semantic_content`. Nas demais regiões, a propriedade visual publicada prevalece sobre um texto legado correspondente. Quando sem substituição visual, o renderizador mantém os valores legados e originais. Blocos recebem um identificador estável quando o editor carrega ou salva o rascunho.

As alterações passam ao iframe por mensagens limitadas ao campo registrado. Atualizações são agrupadas por quadro do navegador, mantendo o documento, a rolagem e o viewport. O salvamento automático, recuperação local e publicação usam as operações existentes. O histórico de desfazer e refazer é da sessão. A restauração usa o valor original da propriedade, com confirmação no rascunho. Títulos e blocos gerenciados pelo CMS mantêm os próprios valores, sem padrão público artificial.

Destinos comerciais continuam em Comunicação → Canais de atendimento. O iframe não recebe o token e os dois modos mantêm os bloqueios de ações externas e envio.

### Aparência e identidade visual

Site e conteúdo → Identidade visual oferece quatro grupos de padrões: site e paleta, títulos, botões e cards. A precedência é estilo original → padrão global publicado → ajuste individual publicado. A prévia em rascunho usa os ajustes privados e recuperáveis do escopo e da identidade. Cada controle informa a origem do valor e permite restaurar a herança. A restauração global exige confirmação. Alterações passam pelo histórico da sessão, salvamento automático e publicação explícita do CMS.

O schema `/api/cms/schema` expõe `appearance.properties`, o inventário por tipo. Os alvos são identificados no renderizador conforme o conteúdo disponível.

| Escopo | Alvos de aparência |
| --- | --- |
| Homepage | Página, sete seções, textos registrados, títulos, CTAs, cards e ícones compatíveis. |
| Catálogo | Página, abertura, cards das nove soluções, fechamento, textos e CTAs. |
| Serviços | Página, abertura, argumento, possibilidades, abordagem e fechamento, cards, títulos, textos, CTAs e efeitos suportados na ilustração secundária. |
| Cabeçalho e rodapé | Cabeçalho, mega menu, cards do menu, rodapé, textos e links registrados. |
| Sobre, Setores, Contato e Agendamento | Página, títulos, introduções e regiões de formulário e botões compatíveis. |
| Blog e Cases | Página, título e região da listagem. |
| Páginas do CMS | Página, título e textos e títulos dos blocos registrados. |

O seletor de cores usa HSL, transparência, HEX, RGB e RGBA, paleta institucional e cores recentes da sessão. Os gradientes lineares usam ângulo e os radiais são elípticos e centralizados. Ambos têm de dois a oito pontos ordenados. A biblioteca Lucide inclui 80 ícones locais com nomes e categorias em português. O editor guarda valores tipados em `managed_pages`, com o registro `site.identidade` para o tema. A edição de efeitos é limitada a superfícies iluminadas e à ilustração suportada, com movimento reduzido preservado. Ajustes por dispositivo, estrutura e edição interna de demonstrativos ou artigos permanecem em etapas futuras.

### Editor de imagens e biblioteca de mídia

A biblioteca usa a tabela `media_images` no Postgres do Supabase e os metadados privados em registros reservados `media:<id>` de `managed_pages`. Formatos JPEG, PNG, WebP, AVIF e GIF estáticos passam por identificação pelo decodificador, conferência de MIME e extensão no upload do painel, validação integral e limites de 2 MiB, 4096 px por lado e 12 megapixels. O teto da aplicação de 100 MiB mede os originais da biblioteca, separado da cota total do banco. Pillow gera miniaturas e versões WebP sob demanda com transparência, orientação EXIF e sem os metadados do original. O upload preserva o original privado e reutiliza arquivos idênticos pelo SHA-256. Arquivos legados podem carecer de nome, dimensões e data.

Os papéis owner e admin podem listar, ler, carregar, alterar metadados e excluir recursos sem referência. As referências incluem blocos, fundos, logos, favicon e capas internas de Blog/Cases, em rascunhos e publicações. O Postgres serializa gravações que criam referências e exclusões. A rota pública só entrega imagens com referências publicadas, e os blobs autorizados do rascunho entram no iframe isolado pelo canal do painel. O Supabase de produção foi consultado por leitura e tinha RLS ativa e nenhuma política de SELECT para as duas tabelas.

Na aba Imagem, os blocos do CMS permitem substituição, dimensões, proporção, preenchimento, ponto focal, recorte, filtros, borda, sombra, texto alternativo, imagem decorativa e legenda. Os fundos compatíveis de página, seção, card, botão, cabeçalho e rodapé suportam preenchimento, posição, repetição e sobreposição solidária à propriedade Fundo. Sobre, Setores, Contato, Agendamento, Blog e Cases usam as superfícies reais que o renderizador disponibiliza. Identidade visual inclui fundo global, logotipo principal, variantes de cabeçalho e rodapé e favicon. O recorte usa coordenadas por instância e renderização CSS. Cenas, ilustrações autorais e ícones continuam em seus renderizadores existentes.
### Estrutura, publicação e histórico

A homepage mantém apresentação e contato em posições fixas. As seções intermediárias podem ser reordenadas. Princípios, Autonomia e Como trabalhamos podem ser ocultadas. Os nove serviços permitem mover as três regiões intermediárias em suas duas ordens originais. As cenas autorais acompanham suas regiões e a ocultação é restrita a Possibilidades. Apresentação e encerramento ficam fixos. O catálogo, o cabeçalho, o rodapé, as listagens e os formulários têm inventários protegidos. Nas páginas institucionais e adicionais com blocos do CMS, os blocos identificados podem ser movidos ou ocultados.

O rascunho altera ordem e visibilidade pelo canal privado da prévia. Publicar requer revisão explícita. Uma revisão engloba o rascunho, a publicação e um identificador de gravação. O backend verifica a revisão dentro da transação antes de escrever. Um conflito preserva a cópia local para exportação ou descarte explícito.

O histórico privado guarda até 20 registros por entidade em chaves reservadas de managed_pages, com data, operação, responsável e snapshot por referência. A restauração cria um rascunho novo. A retenção também conta restaurações, retiradas e salvaguardas de rascunho, portanto versões antigas saem da janela após novas operações. Referências históricas bloqueiam a exclusão de imagens enquanto forem restauráveis. A exclusão de mídia sem referências registra o ID, a operação e o responsável sem guardar o binário.

Páginas, identidade, canais e publicações de Blog e Cases feitas pelo editor têm registros próprios. A prévia histórica renderiza páginas e configurações compartilhadas compatíveis, inclusive Canais. O detalhe histórico de um artigo pode ser comparado e restaurado no editor da coleção. O histórico começa nas operações registradas por esta etapa, com a publicação anterior preservada na primeira substituição quando disponível.

### Comunicação, conteúdo editorial, SEO e marca

Contato e Agendamento têm disponibilidades independentes, instruções e mensagens editáveis em Canais de atendimento. A agenda HTTPS é opcional. O destinatário interno fica fora da API pública e da prévia. Notificações dependem do Resend configurado. A validação de campos, o campo-armadilha e os limites compartilhados de 4 por e-mail, 12 por endereço de conexão e 120 no total por dez minutos protegem os formulários.

Blog e Cases oferecem prévia individual do rascunho e de versões históricas no iframe isolado. Capas internas de rascunho passam pelo painel autenticado. Os links legados continuam válidos. Os endereços diretos de artigos e cases só funcionam quando publicados. Blog e newsletter continuam fora da navegação pública.

Site e conteúdo → SEO reúne metadados globais e por página ou artigo. Título, descrição, canônico local, indexação, Open Graph, Twitter Cards e imagem social usam rascunho, histórico e publicação. O servidor injeta os metadados publicados no HTML e oferece sitemap.xml e robots.txt. Os slugs existentes permanecem reservados.

Com os arquivos oficiais, abra Identidade visual → Editar e selecione Logotipo principal, variantes do cabeçalho e rodapé, Favicon, Marca do painel e Marca da tela de login. Use uma versão horizontal com margens equilibradas e escolha a arte social na área SEO. Os arquivos oficiais ainda estão pendentes.

A auditoria técnica e suas evidências estão em [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md). O histórico e a proteção de mídia também foram validados em PostgreSQL descartável. A leitura de permissões não alterou grants ou políticas remotas.

O [fechamento técnico](FINAL_ACCEPTANCE_MATRIX.md) registra a proposta validada de privilégios mínimos e as dependências externas para o aceite.
