const homeSections = {
  'home.hero': 'Apresentação principal',
  'home.principles': 'Princípios',
  'home.services': 'Soluções',
  'home.autonomy': 'Personalização e autonomia administrativa',
  'home.process': 'Como trabalhamos',
  'home.about': 'Quem somos',
  'home.contact': 'Contato',
};

const earlyDemoServices = new Set(['sites', 'aplicativos', 'ia', 'integracoes', 'cloud']);
const semantic = 'Campos semânticos do banner';
const legacy = 'Textos do layout vinculados por hashes legados';
const code = 'Conteúdo da página mantido no código';
const component = 'Componente mantido no código';

function sectionsForPage(route, fields, schema) {
  if (route === 'inicio') {
    return Object.entries(homeSections).map(([key, title]) => [
      title, key === 'home.hero' && schema ? semantic : code, key,
    ]);
  }
  if (route === 'site.catalogo') return [
    ['Apresentação', code, 'catalog.hero'], ['Catálogo de serviços', code, 'catalog.cards'],
    ['Encerramento', code, 'catalog.closing'],
  ];
  if (route.startsWith('servico-') && solutionCatalog.some(service => route === 'servico-' + service.slug)) {
    const argument = ['Argumentação comercial', code, 'service.argument'];
    const demo = ['Demonstrativo principal', component, 'service.demo'];
    const cards = ['Cards de possibilidades', code, 'service.possibilities'];
    const approach = ['Diferenciais técnicos', code, 'service.approach'];
    const illustration = ['Ilustração secundária', component, 'service.illustration'];
    const middle = earlyDemoServices.has(route.slice(8))
      ? [argument, demo, cards, approach, illustration]
      : [approach, demo, cards, argument, illustration];
    return [['Apresentação', code, 'service.hero'], ...middle, ['Encerramento', code, 'service.closing']];
  }
  if (route === 'cabecalho-site') return [
    ['Cabeçalho', fields.length ? legacy : code, 'shared.header'], ['Mega menu', component, 'shared.mega'],
  ];
  if (route === 'rodape-site') return [
    ['Rodapé', fields.length ? legacy : code, 'shared.footer'],
    ['Canais comerciais', 'Configuração em Comunicação → Canais de atendimento.', 'shared.channels'],
  ];
  if (route === 'site.canais') return [
    ['Cabeçalho', component, 'shared.header'], ['Rodapé', component, 'shared.footer'],
  ];
  if (['contato', 'agendar'].includes(route)) return [
    ['Conteúdo', 'Conteúdo publicado ou página padrão.', 'page.content'],
    ['Formulário', component, 'page.form'],
  ];
  if (['blog', 'cases'].includes(route)) {
    return [['Listagem', 'Exibe os itens publicados da coleção.', 'page.content']];
  }
  if (['sobre', 'setores'].includes(route) || Object.hasOwn(entries, route)) {
    return [['Conteúdo', 'Página padrão ou blocos do CMS.', 'page.content']];
  }
  return [];
}

function renderPageSections(route, fields) {
  const panel = document.querySelector('#section-inventory');
  const sections = sectionsForPage(route, fields, contentSchema);
  panel.hidden = !sections.length;
  const list = panel.querySelector('ol');
  list.replaceChildren();
  for (const [title, description, key] of sections) {
    const row = make('li', '', list);
    if (key) {
      const button = make('button', title, row);
      button.type = 'button';
      button.dataset.previewKey = key;
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => selectPreviewSection(key);
    } else {
      make('strong', title, row);
    }
    make('span', description, row);
  }
}
