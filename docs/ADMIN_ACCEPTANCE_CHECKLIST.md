# Validação consolidada do painel ASSETTO

Use o [painel oficial](https://assettotech.com.br/admin). Registre data, papel utilizado, dispositivo e resultado de cada teste. Use um arquivo descartável, sem dados pessoais ou logotipos de terceiros, e uma página de teste fora do menu. Antes de publicar, anote o estado publicado e obtenha autorização da equipe para usar esse destino. Se a rodada for somente de leitura, execute a parte de rascunho e registre a publicação como pendente. O rascunho de Identidade visual pode afetar várias prévias privadas. Preserve os valores reais dos canais comerciais.

| Caminho no painel | Ação | Resultado esperado | Cuidado | Aprovação ou problema |
| --- | --- | --- | --- | --- |
| Tela de entrada → Minha conta | Entrar com as contas autorizadas de cada papel, conferir o botão de senha, sair e abrir a API privada em uma janela anônima. | Login e saída funcionam, a API retorna 401 sem sessão e o convite aparece apenas para owner. | Use credenciais da equipe. Evite convites de teste. | ☐ |
| Menu lateral | Abrir Página inicial, Catálogo, Serviços, Cabeçalho e rodapé, Biblioteca, Identidade, Sobre, Setores, Blog, Cases, Contato e Agendar. | Os títulos, itens ativos e seções seguem o destino real. | Continue no modo Visualizar. | ☐ |
| Site e conteúdo → Página inicial ou serviço → Pré-visualização | Alternar 1440, 768 e 390 px, escala e modo expandido. Usar o índice de seções e sair por Escape. | A largura interna muda conforme o dispositivo, a escala mantém a largura e o foco volta ao comando de expansão. | Use dados publicados para comparar com o site. | ☐ |
| Site e conteúdo → Página inicial → Editar → Conteúdo | Selecionar trechos de um título por clique e por teclado. Digitar, desfazer, refazer e restaurar. | Só o alvo selecionado muda e a prévia mantém a rolagem. | Restaure o rascunho antes de sair se ele pertencer a uma página real. | ☐ |
| Serviço ou Catálogo → Editar → Aparência, Layout e Animações | Mudar cor com área bidimensional, teclado, HEX ou RGBA. Criar dois tipos de gradiente, ajustar borda e testar movimento reduzido. | A alteração aparece no componente selecionado e outros cards conservam a aparência. | Trabalhe em Rascunho e restaure o valor anterior. | ☐ |
| Página inicial ou Catálogo → Editar → Ícones | Buscar por nome e categoria, selecionar um ícone, alterar espessura e restaurar. | O símbolo, o traço e a restauração aparecem no alvo. | Restrinja o teste ao rascunho. | ☐ |
| Site e conteúdo → Identidade visual → Editar | Mudar uma cor global no rascunho. Revisar um card com estilo individual, retirar a substituição e comparar o padrão herdado. | A personalização individual prevalece e a remoção volta a herdar. | Preserve o tema publicado. | ☐ |
| Site e conteúdo → Biblioteca de mídia | Enviar duas imagens descartáveis por seleção de múltiplos arquivos e por arraste. Testar formatos aceitos, duplicata e arquivo incompatível. | As miniaturas aparecem, a duplicata é reutilizada e entradas inválidas mostram erro. | Use arquivos menores que 2 MiB e confirme que a mídia continua privada. | ☐ |
| Biblioteca de mídia → Imagem selecionada | Alternar grade e lista, pesquisar, ordenar, editar nome, categoria, texto alternativo sugerido e descrição. Abrir a prévia maior. | Os filtros e metadados persistem e a biblioteca mostra tamanho, formato, dimensões e referências. | Use apenas os arquivos descartáveis. | ☐ |
| Nova página → Bloco → Usar da biblioteca → Editar → Imagem | Selecionar a imagem, trocar por outra, usar recorte 4:3, ajustar o ponto focal e a legenda. Desfazer, refazer e restaurar. | A prévia muda sem recarregar o iframe. O original e os outros usos do mesmo arquivo ficam disponíveis. | Para publicar uma imagem informativa, preencha o texto alternativo. | ☐ |
| Serviço, Catálogo ou Cabeçalho → Editar → Imagem | Selecionar um fundo, mudar preenchimento, repetição, ponto focal e opacidade. Ajustar a sobreposição em Fundo na aba Aparência. | O fundo aparece no alvo, o texto permanece legível e as composições existentes continuam disponíveis. | Compare Rascunho e Publicado antes de seguir. | ☐ |
| Site e conteúdo → Identidade visual → Arquivos da marca | Enviar uma imagem transparente, reutilizá-la pela biblioteca e escolher variantes de cabeçalho, rodapé, painel, login, favicon e imagem social. Ajustar a dimensão de um logo, salvar como rascunho e reabrir. | As variantes e dimensões persistem. O painel mostra prévias e o site publicado conserva a versão corrente até confirmar a publicação. | Use rascunho e arquivos aprovados ou descartáveis. | ☐ |
| Identidade visual → Publicar identidade visual → Histórico de versões | Publicar com autorização, conferir tela de login, painel, site, favicon e `og:image`. Restaurar uma versão como rascunho e republicar se aprovado. | As mudanças entram em vigor sem deploy. A versão restaurada permanece privada até publicar. | Preserve o tema e as personalizações fora da marca. | ☐ |
| Comunicação → Canais de atendimento | Conferir estados e destinos de WhatsApp, e-mail, Instagram e formulário. Visualizar os dados de rascunho. | Os destinos continuam centralizados e a prévia bloqueia abertura externa e envio. | Evite enviar mensagens, alterar números ou publicar canais de teste. | ☐ |
| Rascunho → recarregar → novo login | Salvar uma edição na página de teste, recarregar e voltar a Editar. | O ajuste reaparece na prévia do rascunho e o visitante continua vendo o publicado. | Use a página de teste fora do menu. | ☐ |
| Página de teste → Publicar página → Biblioteca | Depois de autorizar esse destino, publicar a página de teste, verificar a imagem pública e tentar excluir o arquivo em uso. Retirar a publicação e remover as referências antes da limpeza. | O arquivo só fica público com referência publicada. A biblioteca bloqueia a exclusão enquanto houver referências públicas ou de rascunho. | Não execute a publicação em uma página real. Confira a retirada e a restauração ao final. | ☐ |
| Biblioteca, editor e site público em celular e tablet | Navegar por teclado, toque e rolagem. Testar painel e iframe nas larguras disponíveis. | A seleção tem foco visível, os controles são alcançáveis e a página não tem rolagem horizontal. | Use exemplos descartáveis e compare a experiência pública aprovada. | ☐ |
| Página inicial → Estrutura da página | Mover Princípios por teclado ou arraste, ocultar e reexibir. Tentar mover apresentação e ocultar Contato. | A prévia muda em rascunho, o conteúdo oculto permanece e os componentes protegidos ficam fixos. | Restaure a estrutura do rascunho ao final. | ☐ |
| Serviço → Estrutura da página | Mover Possibilidades e conferir os demonstrativos e a ilustração. | As cenas acompanham suas regiões e conservam o conteúdo. | Use a prévia e restaure antes de sair. | ☐ |
| Página de teste → Publicar página | Conferir o resumo e cancelar. Reabrir, confirmar somente se autorizado e abrir a página pública. | Cancelar preserva o publicado. Confirmar publica e registra a versão. | Use uma página descartável fora do menu. | ☐ |
| Página de teste → Histórico de versões | Expandir a comparação, visualizar uma versão anterior e restaurar como rascunho. | A prévia histórica é privada e o publicado permanece vigente até confirmação explícita. | Verifique antes e depois em janela anônima. | ☐ |
| Duas sessões → mesma página de teste | Salvar na primeira sessão e tentar salvar na segunda. Abrir o histórico e exportar a cópia local. | A segunda gravação recebe aviso de conflito. O trabalho local continua disponível. | Evite usar uma página com rascunho real. | ☐ |
| Biblioteca de mídia → Histórico de versões | Verificar uma imagem usada apenas em versão histórica e testar a exclusão de outro arquivo descartável sem referências. | A primeira imagem fica protegida. A segunda exclusão aparece na auditoria com data e responsável. | Confirme o nome do arquivo descartável antes de excluir. | ☐ |
| Comunicação → Canais de atendimento | Alterar disponibilidade, instruções e mensagens de Contato e Agendamento em rascunho e abrir as prévias. | As configurações aparecem na prévia. Os destinatários permanecem privados. | Não envie mensagens nem publique alterações de teste. | ☐ |
| Blog/Cases → Item → Pré-visualizar conteúdo e Histórico | Conferir capa e texto em rascunho e numa versão histórica. | A prévia é isolada e a URL pública de um item sem publicação retorna 404. | Use rascunho descartável. | ☐ |
| SEO → Página de teste | Configurar título, canônico e imagem de compartilhamento. Conferir HTML, sitemap e noindex. | Os valores públicos correspondem à publicação; o painel e a prévia têm noindex. | Publique apenas em destino autorizado e restaure a edição anterior. | ☐ |
| Identidade visual → Marca do painel e da tela de login | Preparar as variantes oficiais e conferir proporções após publicação autorizada. | As imagens ficam legíveis no painel, no login e no celular. | Use apenas os arquivos oficiais. | ☐ |

### Separação entre testes técnicos e aceite da equipe

- [x] ACL original, revogação, reversão e cenário do CMS conferidos em PostgreSQL descartável. Revogação autorizada e aplicada em produção, com ACL, dados e APIs verificados.
- [ ] Aceitar leitura da biblioteca e salvar e reler um rascunho descartável com sessão administrativa no painel oficial.
- [x] Troca de senha com encerramento global e tratamento da falha de revogação verificados com respostas simuladas.
- [x] Confirmar HTTPS do domínio institucional, redirecionamento de www e proteção das APIs sem sessão.
- [ ] Conferir Site URL, retornos, templates, expiração de links, JWT e sessões no Supabase.
- [x] Conferir presença das variáveis de Auth e notificações em Vercel Production e identificar redeploy posterior ao cadastro.
- [ ] Conferir remetente e destinatário configurados nos painéis e no recebimento da notificação automática.
- [ ] Com caixas internas autorizadas, aceitar convite e recuperação via SMTP de Auth e confirmar separadamente a chegada de uma notificação do FastAPI.
- [ ] Confirmar adequação do plano Vercel ao uso comercial.
- [ ] Fornecer e aplicar variantes oficiais de cabeçalho, rodapé, favicon, painel, login e imagem social.

A [matriz de aceite](FINAL_ACCEPTANCE_MATRIX.md) contém prioridades, evidências e os passos de configuração.

### Rodada após a auditoria interativa

- [ ] Na homepage, catálogo e nove serviços, abra **Prévia e edição visual** e confira conteúdo, aparência, ícones, espaçamento, imagens e efeitos disponíveis. Em um serviço de teste, edite os rótulos do demonstrativo, teste os estados e restaure o rascunho.
- [ ] Em **Cabeçalho e rodapé**, abra cada tela, siga **Alterar logotipo na Identidade visual** e confira a variante selecionada.
- [ ] Em **SEO → Padrões globais de SEO**, confira a prévia e a precedência de valores individuais antes de publicar.
- [ ] Em **Nova página**, **Blog** e **Cases**, confronte a prévia local com o rascunho salvo e com a URL pública de um destino descartável.
- [ ] De **Contato** e **Agendar**, siga o atalho de configuração. Em **Canais de atendimento**, confira rótulos, campos opcionais, endereço publicado e destinatários privados.
- [ ] Na **Biblioteca de mídia**, confira carregamento, vazio, filtro e tentativa após falha.

Veja a [rastreabilidade A-01 a A-14](ADMIN_AUDIT_TRACEABILITY.md) para distinguir correções verificadas e pendências.

- [ ] Em **Visão geral**, combine busca e filtros e abra um rascunho pelo resultado.
- [ ] Em **Estrutura da página**, reordene e oculte um card nativo no rascunho. Confira a prévia, o retorno de foco e a restauração.
- [ ] Em **Canais de atendimento**, oculte um campo opcional e confirme a visualização do formulário. Confira que não é possível tornar obrigatório um campo oculto.
- [ ] Na página CMS descartável, confira URL e presença no menu adicional antes e depois da publicação e retirada.

Os resultados técnicos estão em [AUDITORIA](TECHNICAL_AUDIT.md). A tabela acima é o roteiro de aceite com conta real. Use caixas internas autorizadas e conteúdo descartável. Registre como pendente qualquer cenário que dependa de autorização de publicação, configuração de SMTP ou arquivos oficiais ainda não fornecidos.
