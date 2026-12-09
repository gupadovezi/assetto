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
const editableText = 'Textos disponíveis no editor visual';
const component = 'Componente compartilhado; altere as propriedades disponíveis na prévia.';

function sectionsForPage(route, fields, schema) {
  if (route === 'inicio') {
    return Object.entries(homeSections).map(([key, title]) => [
      title, key === 'home.hero' && schema ? semantic : editableText, key,
    ]);
  }
  if (route === 'site.catalogo') return [
    ['Apresentação', editableText, 'catalog.hero'], ['Catálogo de serviços', editableText, 'catalog.cards'],
    ['Encerramento', editableText, 'catalog.closing'],
  ];
  if (route.startsWith('servico-') && solutionCatalog.some(service => route === 'servico-' + service.slug)) {
    const argument = ['Argumentação comercial', editableText, 'service.argument'];
    const demo = ['Demonstrativo principal', 'Edite rótulos e descrições disponíveis na prévia. A lógica da simulação é protegida.', 'service.demo'];
    const cards = ['Cards de possibilidades', editableText, 'service.possibilities'];
    const approach = ['Diferenciais técnicos', editableText, 'service.approach'];
    const illustration = ['Ilustração secundária', 'Substitua a imagem decorativa ou ajuste seus efeitos na prévia.', 'service.illustration'];
    const middle = earlyDemoServices.has(route.slice(8))
      ? [argument, demo, cards, approach, illustration]
      : [approach, demo, cards, argument, illustration];
    return [['Apresentação', editableText, 'service.hero'], ...middle, ['Encerramento', editableText, 'service.closing']];
  }
  if (route === 'cabecalho-site') return [
    ['Cabeçalho', fields.length ? legacy + ' e editor visual' : editableText, 'shared.header'],
    ['Mega menu', editableText, 'shared.mega'],
  ];
  if (route === 'rodape-site') return [
    ['Rodapé', fields.length ? legacy + ' e editor visual' : editableText, 'shared.footer'],
    ['Canais comerciais', 'Configuração em Comunicação → Canais de atendimento.', 'shared.channels'],
  ];
  if (route === 'site.canais') return [
    ['Cabeçalho', component, 'shared.header'], ['Rodapé', component, 'shared.footer'],
  ];
  if (['contato', 'agendar'].includes(route)) return [
    ['Conteúdo', 'Conteúdo publicado ou página padrão.', 'page.content'],
    ['Formulário', 'Configure destinos e mensagens em Canais de atendimento. A validação dos campos é protegida.', 'page.form'],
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
  let sections = sectionsForPage(route, fields, contentSchema);
  const rules = rulesForStructure(route);
  const order = pageStructure?.order?.length ? pageStructure.order : rules.order;
  if (rules.managed) {
    sections = order.map((key, index) => {
      const block = [...blocks.children].find(node => 'block.' + node.dataset.visualBlock === key);
      return [block?.querySelector('[name="heading"]')?.value || 'Bloco ' + (index + 1), editableText, key];
    });
  } else if (order.length) {
    const byKey = new Map(sections.map(row => [row[2], row]));
    sections = order.flatMap(key => {
      const list = byKey.has(key) ? [byKey.get(key)] : [];
      const embedded = earlyDemoServices.has(route.slice(8))
        ? { 'service.argument': 'service.demo', 'service.approach': 'service.illustration' }
        : { 'service.approach': 'service.demo', 'service.argument': 'service.illustration' };
      if (byKey.has(embedded[key])) list.push(byKey.get(embedded[key]));
      return list;
    });
  }
  const cardKeys = rules.hideable.filter(key => /^(home|catalog|service)\.card\./.test(key));
  const orderedCards = pageStructure?.cards?.length === cardKeys.length && cardKeys.length
    ? pageStructure.cards : cardKeys.sort((first, second) => {
      if (first.startsWith('service.')) return Number(first.split('.').at(-1)) - Number(second.split('.').at(-1));
      return solutionCatalog.findIndex(item => first.endsWith('.' + item.slug)) -
        solutionCatalog.findIndex(item => second.endsWith('.' + item.slug));
    });
  for (const key of orderedCards) {
    const id = key.split('.').at(-1);
    const title = solutionCatalog.find(item => item.slug === id)?.title || 'Possibilidade ' + id;
    sections.push(['Card · ' + title, 'A visibilidade é aplicada na publicação.', key]);
  }
  panel.hidden = !sections.length;
  const list = panel.querySelector('ol');
  list.replaceChildren();
  const reset = panel.querySelector('#structure-restore');
  reset.hidden = !pageStructure || !rules.order.length;
  reset.onclick = () => writeStructure(null, route, fields);
  for (const [title, description, key] of sections) {
    const row = make('li', '', list);
    row.dataset.sectionKey = key;
    if (key && !/^(home|catalog|service)\.card\./.test(key)) {
      const button = make('button', title, row);
      button.type = 'button';
      button.dataset.previewKey = key;
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => selectPreviewSection(key);
    } else {
      make('strong', title, row);
    }
    const hidden = Boolean(pageStructure?.hidden?.includes(key));
    make('span', description + (hidden ? ' · Oculta' : ''), row);
    if (!rules.movable.includes(key) && !orderedCards.includes(key)) {
      make('small', 'Posição fixa para preservar a composição e os vínculos da página.', row);
    }
    const changeOrder = destination => {
      const order = [...(pageStructure?.order?.length ? pageStructure.order : rules.order)];
      const i = order.indexOf(key);
      const j = order.indexOf(destination);
      if (i < 0 || j < 0 || !rules.movable.includes(order[j])) return;
      [order[i], order[j]] = [order[j], order[i]];
      writeStructure({ ...pageStructure, order, hidden: pageStructure?.hidden || [] }, route, fields);
    };
    if (rules.movable.includes(key)) {
      row.draggable = true;
      row.ondragstart = event => event.dataTransfer.setData('application/x-assetto-section', key);
      row.ondragover = event => event.preventDefault();
      row.ondrop = event => {
        event.preventDefault();
        const source = event.dataTransfer.getData('application/x-assetto-section');
        if (!rules.movable.includes(source)) return;
        const order = [...(pageStructure?.order?.length ? pageStructure.order : rules.order)];
        const i = order.indexOf(key), j = order.indexOf(source);
        if (i < 0 || j < 0) return;
        [order[i], order[j]] = [order[j], order[i]];
        writeStructure({ ...pageStructure, order, hidden: pageStructure?.hidden || [] }, route, fields);
      };
      for (const [label, offset] of [['Subir', -1], ['Descer', 1]]) {
        const button = make('button', label, row);
        button.type = 'button';
        button.dataset.sectionAction = label;
        button.setAttribute('aria-label', label + ' ' + title);
        const neighbor = order[order.indexOf(key) + offset];
        button.disabled = !rules.movable.includes(neighbor);
        button.onclick = () => changeOrder(neighbor);
      }
    }
    if (orderedCards.includes(key)) {
      const index = orderedCards.indexOf(key);
      for (const [label, offset] of [['Subir', -1], ['Descer', 1]]) {
        const button = make('button', label, row);
        button.type = 'button';
        button.dataset.sectionAction = label;
        button.setAttribute('aria-label', label + ' ' + title);
        const neighbor = index + offset;
        button.disabled = !orderedCards[neighbor];
        button.onclick = () => {
          const cards = [...orderedCards];
          [cards[index], cards[neighbor]] = [cards[neighbor], cards[index]];
          writeStructure({
            ...pageStructure, cards, order: pageStructure?.order || [], hidden: pageStructure?.hidden || [],
          }, route, fields);
        };
      }
    }
    if (rules.hideable.includes(key)) {
      const toggle = make('button', hidden ? 'Reexibir' : 'Ocultar', row);
      toggle.type = 'button';
      toggle.dataset.sectionAction = 'visibility';
      toggle.setAttribute('aria-label', (hidden ? 'Reexibir ' : 'Ocultar ') + title);
      toggle.onclick = () => {
        const hiddenKeys = new Set(pageStructure?.hidden || []);
        if (hidden) hiddenKeys.delete(key);
        else hiddenKeys.add(key);
        writeStructure({ ...pageStructure, order: pageStructure?.order || [], hidden: [...hiddenKeys] }, route, fields);
      };
    }
  }
}

function rulesForStructure(route) {
  if (route === 'inicio' && !document.querySelector('#use-layout').checked && !pageVisualOnly) {
    return { order: [], movable: [], hideable: [] };
  }
  if ((route === 'inicio' || route === 'site.catalogo' || route.startsWith('servico-')) &&
      (pageVisualOnly || document.querySelector('#use-layout').checked)) {
    return contentSchema?.structure?.[route] || { order: [], movable: [], hideable: [] };
  }
  if (!pageVisualOnly && !['cabecalho-site', 'rodape-site', 'site.canais', 'site.identidade', 'site.catalogo'].includes(route)) {
    const keys = [...blocks.children].map(node => 'block.' + node.dataset.visualBlock);
    if (keys.length && (entries[route]?.draft?.blocks?.length || editedPage)) {
      return { order: keys, movable: keys, hideable: keys, managed: true };
    }
  }
  return { order: [], movable: [], hideable: [] };
}

let pageStructure = null;
function writeStructure(value, route, fields) {
  const before = pageStructure;
  const history = visualHistory();
  history.undo.push({ structure: true, before, after: value });
  history.redo.length = 0;
  applyEditorStructure(value, route, fields);
  updateVisualHistoryControls();
}

function applyEditorStructure(value, route, fields) {
  const button = document.activeElement;
  const focusKey = button?.closest('[data-section-key]')?.dataset.sectionKey;
  pageStructure = value;
  stagePage(true);
  if (previewVersion.value !== 'draft' || !previewPort) {
    previewVersion.value = 'draft';
    refreshPreview();
  } else previewPort.postMessage({ type: 'structure-value', structure: value });
  renderPageSections(route, fields);
  if (focusKey) {
    const row = [...document.querySelectorAll('#section-inventory [data-section-key]')]
      .find(item => item.dataset.sectionKey === focusKey);
    const action = [...(row?.querySelectorAll('button') || [])].find(item =>
      !item.disabled && item.dataset.sectionAction === button.dataset.sectionAction);
    (action || row?.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }
}
