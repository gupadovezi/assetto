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
      title, key === 'home.hero' && schema ? semantic : code,
    ]);
  }
  if (route === 'site.catalogo') return [
    ['Apresentação', code], ['Catálogo de serviços', code], ['Encerramento', code],
  ];
  if (route.startsWith('servico-') && solutionCatalog.some(service => route === 'servico-' + service.slug)) {
    const argument = ['Argumentação comercial', code];
    const demo = ['Demonstrativo principal', component];
    const cards = ['Cards de possibilidades', code];
    const approach = ['Diferenciais técnicos', code];
    const illustration = ['Ilustração secundária', component];
    const middle = earlyDemoServices.has(route.slice(8))
      ? [argument, demo, cards, approach, illustration]
      : [approach, demo, cards, argument, illustration];
    return [['Apresentação', code], ...middle, ['Encerramento', code]];
  }
  if (route === 'cabecalho-site') return [
    ['Cabeçalho', fields.length ? legacy : code], ['Mega menu', component],
  ];
  if (route === 'rodape-site') return [
    ['Rodapé', fields.length ? legacy : code],
    ['Canais comerciais', 'E-mail e telefone em Canais de atendimento. Instagram na configuração do servidor.'],
  ];
  return [];
}

function renderPageSections(route, fields) {
  const panel = document.querySelector('#section-inventory');
  const sections = sectionsForPage(route, fields, contentSchema);
  panel.hidden = !sections.length;
  const list = panel.querySelector('ol');
  list.replaceChildren();
  for (const [title, description] of sections) {
    const row = make('li', '', list);
    make('strong', title, row);
    make('span', description, row);
  }
}
