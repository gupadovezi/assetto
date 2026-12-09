const seoPanel = document.querySelector('#seo-editor');
const seoDirectory = document.querySelector('#seo-directory');
const seoFields = document.querySelector('#seo-fields');
let pageSeo = null;
let openSeoOnNavigate = false;

const seoInputs = [
  ['title', 'Título SEO', 100], ['description', 'Descrição SEO', 300],
  ['canonical', 'Caminho canônico no domínio oficial', 200],
  ['share_title', 'Título de compartilhamento', 100],
  ['share_description', 'Descrição de compartilhamento', 300],
];

function renderSeoDirectory() {
  const target = document.querySelector('#seo-targets');
  target.replaceChildren();
  const routes = ['site.identidade', 'inicio', 'site.catalogo',
    ...solutionCatalog.map(service => 'servico-' + service.slug), 'sobre', 'setores',
    ...Object.keys(entries).filter(route => !Object.hasOwn(headings, route) &&
      !Object.hasOwn(pageCatalog, route))];
  for (const route of [...new Set(routes)]) {
    const label = route === 'site.identidade' ? 'Padrões globais de SEO' :
      pageCatalog[route]?.title || headings[route] || entries[route]?.draft?.title || route;
    const link = navLink(label, '#' + route, make('p', '', target));
    link.addEventListener('click', () => { openSeoOnNavigate = true; });
  }
  for (const [route, label] of [['blog', 'SEO de artigos no Blog'], ['cases', 'SEO de Cases']]) {
    navLink(label, '#' + route, make('p', '', target));
  }
}

function renderPageSeo(route, initial) {
  pageSeo = initial || {};
  seoFields.replaceChildren();
  seoPanel.hidden = ['site.canais', 'cabecalho-site', 'rodape-site', 'blog', 'cases'].includes(route);
  seoPanel.open = openSeoOnNavigate && !seoPanel.hidden;
  openSeoOnNavigate = false;
  if (seoPanel.hidden) return;
  const edit = (key, value) => {
    pageSeo = { ...pageSeo, [key]: value };
    stagePage(true);
  };
  const pathDisplay = make('p', '', seoFields);
  pathDisplay.textContent = 'Endereço do conteúdo · ' + (editor.elements.slug.value || 'defina o endereço na página');
  for (const [key, caption, limit] of seoInputs) {
    if (route === 'site.identidade' && key === 'canonical') continue;
    const input = make(limit > 200 ? 'textarea' : 'input', '', make('label', caption, seoFields));
    input.maxLength = limit;
    input.value = initial?.[key] || '';
    if (key === 'canonical') {
      input.placeholder = '/solucoes';
      input.pattern = '/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*)?';
    }
    input.oninput = () => { if (input.validity.valid) edit(key, input.value.trim()); };
  }
  const index = make('select', '', make('label', 'Indexação', seoFields));
  for (const [value, label] of [['', 'Usar padrão'], ['true', 'Permitir indexação'], ['false', 'Solicitar não indexação']]) {
    make('option', label, index).value = value;
  }
  index.value = initial?.index == null ? '' : String(initial.index);
  index.onchange = () => edit('index', index.value ? index.value === 'true' : null);
  const note = make('p', '', seoFields);
  const update = () => { note.textContent = pageSeo.image_id ? 'Imagem de compartilhamento selecionada.' : 'Imagem de compartilhamento por padrão.'; };
  mediaButton(seoFields, 'Selecionar imagem de compartilhamento', () => chooseMedia(item => {
    if (route !== editor.dataset.route) return;
    edit('image_id', item.id);
    update();
  }));
  mediaButton(seoFields, 'Remover imagem escolhida', () => { edit('image_id', null); update(); });
  mediaButton(seoFields, 'Salvar rascunho', () => pageSave?.flush());
  const status = make('p', '', seoFields);
  status.setAttribute('role', 'status');
  mediaButton(seoFields, 'Revisar e publicar', async event => {
    const source = document.querySelector('#publish-page');
    await publishEditorPage(source);
    status.textContent = pageStatus.textContent;
  });
  update();
  if (seoPanel.open) seoPanel.scrollIntoView({ block: 'start' });
}

fetch(apiBase + '/api/cms/pages', { cache: 'no-store' }).then(response => response.ok ? response.json() : null)
  .then(pages => {
    const identity = pages?.['site.identidade']?.appearance;
    if (!identity) return;
    for (const node of document.querySelectorAll('[data-admin-brand]')) {
      const media = identity['logo-' + node.dataset.adminBrand]?.media || identity.logo?.media;
      if (!validMediaPlacement(media)) continue;
      const logo = new Image();
      logo.className = 'admin-brand-image';
      logo.alt = 'ASSETTO';
      logo.onload = () => {
        node.replaceChildren(logo);
        if (node.dataset.adminBrand === 'admin') make('span', 'Administração', node);
      };
      logo.src = mediaSource(media.image_id);
    }
    if (identity.favicon?.media) paintFavicon(identity.favicon.media);
  }).catch(() => {});
