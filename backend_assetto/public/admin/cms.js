const editor = document.querySelector('#page-editor');
const blocks = document.querySelector('#blocks');
const pageStatus = document.querySelector('#page-status');
const nav = document.querySelector('#admin-nav');
const contactForm = document.querySelector('#site-settings');
const collectionPanel = document.querySelector('#collection-panel');
const headings = {
  painel: 'Dashboard', conta: 'Minha conta', 'site.configuracoes': 'Configurações do site',
  'nova-pagina': 'Nova página', 'site.catalogo': 'Catálogo de soluções',
  'site.canais': 'Canais de atendimento', 'site.identidade': 'Identidade visual', 'site.midia': 'Biblioteca de mídia',
};
const mainPages = ['inicio', 'sobre', 'setores', 'cases', 'blog', 'contato', 'agendar'];
const sharedPages = ['cabecalho-site', 'rodape-site'];
let entries = {};
let originalLayouts = {};
let contentSchema;
let homeLegacy = {};
let homeSemantic = {};
let pageVisual = {};
let pageAppearance = {};
let pageVisualOnly = false;
let pageLegacy = {};
let siteSettings;
let storagePrefix;
let pageSave;
let editedPage = false;
let collectionRevision = 0;
const writes = new Map();
const statusOwners = new WeakMap();
let newPageSlug = '';
let pendingScreen = false;
const navigationToggle = document.querySelector('#navigation-toggle');
navigationToggle.onclick = () => {
  navigationToggle.setAttribute('aria-expanded', String(navigationToggle.getAttribute('aria-expanded') === 'false'));
};

const iconPaths = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  page: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',
  service: 'M12 3l9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  layout: 'M3 4h18v16H3z M3 8h18 M3 16h18',
  contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2a8 5 0 0 1 16 0v2',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
};

function addIcon(node, name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', iconPaths[name]);
  svg.append(path);
  node.prepend(svg);
}

async function flushWorkspace() {
  await Promise.all([pageSave?.flush(), collectionSave?.flush()]);
}

function make(tag, label, parent) {
  const node = document.createElement(tag);
  node.textContent = label;
  parent.append(node);
  return node;
}

function navLink(label, href, parent) {
  const node = make('a', label, parent);
  node.href = href;
  return node;
}

async function adminRequest(endpoint, method = 'GET', body, type = 'application/json', extraHeaders = {}) {
  const response = await fetch(apiBase + '/api/' + endpoint, {
    method, cache: 'no-store', headers: { ...adminHeaders(), 'Content-Type': type, ...extraHeaders },
    body: type === 'application/json' && body !== undefined ? JSON.stringify(body) : body,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (response.status === 401) {
      invalidateAdminSession();
      throw new Error('Sessão expirada. Entre novamente.');
    }
    if (endpoint === 'site/admin/channels' && Array.isArray(error.detail)) {
      const messages = error.detail.map(item => item.msg?.replace(/^Value error, /, '')).filter(Boolean);
      if (messages.length) throw new Error(messages.join(' '));
    }
    throw new Error(typeof error.detail === 'string' ? error.detail : 'Confira os campos e tente novamente.');
  }
  const result = await response.json();
  const stateHeader = response.headers.get('X-CMS-State');
  if (stateHeader && result && typeof result === 'object') result._state = JSON.parse(stateHeader);
  return result;
}

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(storagePrefix + key)); }
  catch { return null; }
}

function localArticleIds(kind) {
  const prefix = storagePrefix + kind + ':';
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix))
      .map(key => key.slice(prefix.length)).filter(id => /^[a-f0-9]{32}$/.test(id));
  } catch {
    return [];
  }
}

function autosave(key, status, save) {
  let timer;
  let latest;
  let dirty = false;
  const storageKey = storagePrefix + key;
  const owner = Symbol();
  statusOwners.set(status, owner);
  const report = (message, state = 'pending') => {
    if (statusOwners.get(status) === owner) {
      status.textContent = message;
      status.dataset.state = state;
    }
  };

  function flush() {
    clearTimeout(timer);
    if (!dirty) return writes.get(storageKey) || Promise.resolve(true);
    dirty = false;
    const snapshot = latest;
    const previous = writes.get(storageKey);
    const write = Promise.resolve(previous).then(async () => {
      if (latest === snapshot) report('Salvando…');
      try {
        const saved = await save(snapshot);
        if (latest !== snapshot) return saved;
        if (saved) {
          try {
            if (localStorage.getItem(storageKey) === JSON.stringify(snapshot)) localStorage.removeItem(storageKey);
          } catch {}
          report('Salvo automaticamente.', 'success');
        } else {
          report('Preencha os campos obrigatórios para sincronizar o rascunho.', 'warning');
        }
        return saved;
      } catch (error) {
        if (latest === snapshot) {
          dirty = true;
          report('Sincronização pendente. ' + error.message, 'warning');
        }
        return false;
      }
    });
    writes.set(storageKey, write);
    write.finally(() => {
      if (writes.get(storageKey) === write) writes.delete(storageKey);
    });
    return write;
  }

  return {
    stage(value) {
      latest = value;
      dirty = true;
      clearTimeout(timer);
      try {
        localStorage.setItem(storageKey, JSON.stringify(value));
        report('Rascunho salvo neste navegador. Sincronizando…');
      } catch {
        report('Aguardando salvamento no servidor…');
      }
      timer = setTimeout(flush, 650);
    },
    flush,
    async cancel() {
      clearTimeout(timer);
      dirty = false;
      latest = null;
      await writes.get(storageKey);
      dirty = false;
      try { localStorage.removeItem(storageKey); } catch {}
    },
  };
}

function renderNavigation() {
  const openGroups = new Set([...nav.querySelectorAll('details[open]')].map(group => group.dataset.group));
  const isFirstRender = !nav.firstChild;
  nav.replaceChildren();

  function group(label) {
    const section = make('div', '', nav);
    make('p', label, section).className = 'nav-label';
    return section;
  }

  function link(parent, key, icon, label) {
    const title = label || (Object.hasOwn(pageCatalog, key) ? pageCatalog[key].title : entries[key]?.draft?.title || headings[key]);
    addIcon(navLink(title, '#' + key, parent), icon);
  }

  function subgroup(parent, title, icon, keys) {
    const details = make('details', '', parent);
    details.dataset.group = title;
    details.open = openGroups.has(title) || (isFirstRender && title === 'Demais páginas');
    addIcon(make('summary', title, details), icon);
    const children = make('div', '', details);
    children.className = 'nav-children';
    for (const key of keys) {
      const service = solutionCatalog.find(item => key === 'servico-' + item.slug);
      link(children, key, icon, service?.title);
    }
  }

  link(group('Visão geral'), 'painel', 'overview');
  const content = group('Site e conteúdo');
  link(content, 'inicio', 'page', 'Página inicial');
  link(content, 'site.catalogo', 'page');
  link(content, 'site.identidade', 'settings', headings['site.identidade']);
  link(content, 'site.seo', 'settings', 'SEO');
  link(content, 'site.midia', 'page');
  subgroup(content, 'Páginas de serviços', 'service', solutionCatalog.map(item => 'servico-' + item.slug)
    .filter(key => Object.hasOwn(pageCatalog, key)));
  subgroup(content, 'Cabeçalho e rodapé', 'layout', sharedPages);
  subgroup(content, 'Demais páginas', 'page', [
    'sobre', 'setores', 'blog', 'cases',
    ...Object.keys(entries).filter(key => !Object.hasOwn(pageCatalog, key) && !Object.hasOwn(headings, key)), 'nova-pagina',
  ]);
  const communication = group('Comunicação');
  link(communication, 'site.canais', 'contact');
  link(communication, 'contato', 'contact');
  link(communication, 'agendar', 'contact');
  const administration = group('Configurações');
  link(administration, 'conta', 'account');
  markActive();
}

function markActive() {
  const active = location.hash.split('/')[0] || '#painel';
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === active) {
      link.setAttribute('aria-current', 'page');
      const group = link.closest('details');
      if (group) group.open = true;
    } else link.removeAttribute('aria-current');
  }
}

function renderDashboard() {
  const dashboard = document.querySelector('#dashboard');
  dashboard.replaceChildren();
  make('p', 'Acompanhe o conteúdo gerenciado e acesse as tarefas mais frequentes.', dashboard).className = 'muted';
  const native = [...mainPages, 'site.catalogo', ...solutionCatalog.map(item => 'servico-' + item.slug)];
  const pages = Object.entries(entries).filter(([slug]) =>
    !sharedPages.includes(slug) && slug !== 'site.identidade');
  const published = pages.filter(([, entry]) => entry.published);
  const pending = pages.filter(([, entry]) => !entry.published || entry.state?.pending);
  const metrics = make('dl', '', dashboard);
  metrics.className = 'dashboard-grid';
  for (const [label, count] of [
    ['Rotas públicas nativas', native.length],
    ['Páginas com publicação CMS', published.length + ' de ' + pages.length + ' gerenciadas'],
    ['Páginas com rascunho pendente', pending.length],
  ]) {
    const card = make('div', '', metrics);
    card.className = 'metric-card';
    make('dt', label, card);
    make('dd', String(count), card);
  }
  const directory = make('section', '', dashboard);
  directory.className = 'surface';
  make('h2', 'Páginas e situação editorial', directory);
  const search = make('input', '', make('label', 'Buscar pelo título ou endereço', directory));
  search.type = 'search';
  const filter = make('select', '', make('label', 'Exibir', directory));
  for (const [id, label] of [['all', 'Todas as páginas'], ['native', 'Rotas nativas'],
    ['cms', 'Gerenciadas pelo CMS'], ['published', 'Publicadas pelo CMS'], ['pending', 'Rascunhos pendentes']]) {
    make('option', label, filter).value = id;
  }
  const status = make('p', '', directory);
  status.setAttribute('role', 'status');
  const list = make('ul', '', directory);
  const update = () => {
    list.replaceChildren();
    const term = search.value.trim().toLocaleLowerCase('pt-BR');
    const source = { all: [...new Set([...native, ...pages.map(([slug]) => slug)])],
      native, cms: pages.map(([slug]) => slug), published: published.map(([slug]) => slug),
      pending: pending.map(([slug]) => slug) }[filter.value];
    for (const slug of source) {
      const entry = entries[slug];
      const title = entry?.draft?.title || headings[slug] || pageCatalog[slug]?.title || slug;
      if (![title, slug].some(value => value.toLocaleLowerCase('pt-BR').includes(term))) continue;
      const item = make('li', '', list);
      navLink(title, '#' + slug, item);
      const state = entry?.published ? 'CMS publicado' : native.includes(slug) ? 'Página nativa' : 'Rascunho';
      make('small', ' · ' + state + (entry?.state?.pending ? ' · Alterações pendentes' : ''), item);
    }
    status.textContent = list.childElementCount ? list.childElementCount + ' páginas encontradas.'
      : 'Nenhuma página corresponde ao filtro.';
  };
  search.oninput = filter.onchange = update;
  update();
  const overview = make('section', '', dashboard);
  overview.className = 'surface';
  make('h2', 'Coleções e mídia', overview);
  for (const [label, route, endpoint, count] of [
    ['Artigos', 'blog', 'blog/admin/all', items => items.filter(item => item.published).length + ' publicados'],
    ['Cases', 'cases', 'cases/admin/all', items => items.filter(item => item.published).length + ' publicados'],
    ['Biblioteca de mídia', 'site.midia', 'cms/admin/images', result => result.images.length + ' arquivos'],
  ]) {
    const row = make('p', '', overview);
    navLink(label, '#' + route, row);
    const detail = make('span', ' · Consultando…', row);
    adminRequest(endpoint).then(result => {
      detail.textContent = ' · ' + count(result);
    }).catch(() => {
      detail.textContent = ' · Indisponível. Abra a área para tentar novamente.';
    });
  }
  if (!pages.length) make('p', 'Nenhuma página foi editada pelo CMS ainda.', dashboard).className = 'muted';
  const tasks = make('section', '', dashboard);
  tasks.className = 'surface';
  make('h2', 'Atalhos', tasks);
  const shortcuts = make('ul', '', tasks);
  shortcuts.className = 'shortcuts';
  for (const [label, route, icon] of [
    ['Editar a página inicial', 'inicio', 'page'],
    ['Criar página adicional', 'nova-pagina', 'layout'],
    ['Gerenciar artigos', 'blog', 'page'],
    ['Gerenciar cases', 'cases', 'page'],
    ['Atualizar canais de atendimento', 'site.canais', 'contact'],
  ]) {
    addIcon(navLink(label, '#' + route, make('li', '', shortcuts)), icon);
  }
}

function publicRoute(slug) {
  if (slug.startsWith('servico-') && Object.hasOwn(pageCatalog, slug)) return 'servicos/' + slug.slice(8);
  return mainPages.includes(slug) ? slug : 'pagina/' + slug;
}

function editableBlock(data = {}) {
  const fieldset = document.createElement('fieldset');
  fieldset.dataset.image = data.image_id || '';
  fieldset.dataset.visualBlock = data.visual_id || crypto.randomUUID().replaceAll('-', '');
  fieldset.innerHTML = `
    <legend>Bloco de conteúdo</legend>
    <label>Título do bloco <input name="heading" maxlength="180"></label>
    <label>Texto <textarea name="text" rows="4" maxlength="10000"></textarea></label>
    <label>Imagem <input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif"></label>
    <label>Descrição da imagem <input name="alt" maxlength="350"></label>
    <p class="image-status"></p>
    <div class="editor-actions"><button type="button" class="secondary" data-action="up">Subir</button>
    <button type="button" class="secondary" data-action="down">Descer</button>
    <button type="button" class="secondary" data-action="library">Usar da biblioteca</button>
    <button type="button" class="secondary" data-action="image">Remover imagem</button>
    <button type="button" class="secondary" data-action="block">Remover bloco</button></div>`;
  for (const key of ['heading', 'text', 'alt']) fieldset.querySelector(`[name="${key}"]`).value = data[key] || '';
  if (data.image_id) showImage(fieldset);
  blocks.append(fieldset);
}

const privateImageRequests = new Map();
function privateImage(id, variant) {
  const key = [storagePrefix, id, variant].join(':');
  if (privateImageRequests.has(key)) return privateImageRequests.get(key);
  const promise = requestPrivateImage(id, variant).catch(error => {
    privateImageRequests.delete(key);
    throw error;
  });
  privateImageRequests.set(key, promise);
  if (privateImageRequests.size > 14) privateImageRequests.delete(privateImageRequests.keys().next().value);
  return promise;
}

async function requestPrivateImage(id, variant) {
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Error('Imagem inválida.');
  const response = await fetch(apiBase + '/api/cms/admin/images/' + id + (variant ? '?variant=' + variant : ''), {
    headers: adminHeaders(), cache: 'no-store',
  });
  if (!response.ok) throw new Error('Imagem indisponível.');
  return response.blob();
}

async function showImage(fieldset) {
  const status = fieldset.querySelector('.image-status');
  status.replaceChildren();
  const id = fieldset.dataset.image;
  if (!id) return;
  try {
    const data = await privateImage(id);
    if (fieldset.dataset.image !== id || !status.isConnected) return;
    const image = make('img', '', status);
    const url = URL.createObjectURL(data);
    image.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
    image.addEventListener('error', () => URL.revokeObjectURL(url), { once: true });
    image.src = url;
    image.alt = fieldset.querySelector('[name="alt"]').value;
  } catch (error) {
    if (fieldset.dataset.image === id) status.textContent = error.message;
  }
}

function snapshotPage() {
  const layout = document.querySelector('#layout-editor');
  const isHome = editor.dataset.route === 'inicio';
  const legacy = { ...pageLegacy };
  if (!layout.hidden) {
    for (const input of layout.querySelectorAll('textarea')) {
      if (input.value !== input.defaultValue || Object.hasOwn(legacy, input.name)) {
        legacy[input.name] = input.value;
      }
    }
  }
  const semantic = { ...homeSemantic };
  if (isHome && !layout.hidden) {
    for (const input of document.querySelectorAll('#hero-fields [data-cms-key]')) {
      if (input.dataset.edited) semantic[input.dataset.cmsKey] = input.value;
    }
  }
  return {
    route: editor.dataset.route,
    slug: editor.elements.slug.value.trim(),
    base_revision: pageConflictBase || entries[editor.elements.slug.value.trim()]?.state?.revision || 'new',
    title: editor.elements.title.value.trim(),
    show_in_menu: editor.elements.show_in_menu.checked,
    layout_text: isHome || !layout.hidden ? legacy : null,
    visual_content: pageVisual,
    appearance: pageAppearance,
    structure: pageStructure,
    seo: pageSeo,
    visual_only: pageVisualOnly,
    ...(isHome ? { layout_enabled: !layout.hidden, semantic_content: semantic } : {}),
    blocks: [...blocks.children].map(block => ({
      ...Object.fromEntries(['heading', 'text', 'alt'].map(name => [name, block.querySelector(`[name="${name}"]`).value.trim()])),
      image_id: block.dataset.image || null,
      visual_id: block.dataset.visualBlock,
    })),
  };
}

async function savePage(snapshot, publish = false) {
  const { slug, route, base_revision, ...content } = snapshot;
  const isVirtual = ['site.catalogo', 'site.identidade'].includes(route) && slug === route;
  if ((!isVirtual && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) || slug.length > 100 || !content.title) return false;
  if (!isVirtual && Object.hasOwn(headings, slug)) throw new Error('Esse endereço é reservado ao painel.');
  if (publish && content.blocks.some(block => block.image_id && !block.alt)) {
    throw new Error('Informe a descrição da imagem.');
  }
  const creatingFromIndex = route === 'nova-pagina';
  if (creatingFromIndex && Object.hasOwn(pageCatalog, slug)) throw new Error('Esse endereço pertence a uma página do site.');
  if (creatingFromIndex && Object.hasOwn(entries, slug) && newPageSlug !== slug) {
    throw new Error('Já existe uma página com esse endereço.');
  }
  const revision = entries[slug]?.state?.revision || 'new';
  if (pageConflictBase && route === editor.dataset.route && base_revision !== revision) {
    throw new Error('Existe uma revisão mais recente. Exporte a cópia local ou carregue o rascunho do servidor.');
  }
  const { _state, ...draft } = await adminRequest('cms/admin/pages/' + slug, 'PUT',
    { ...content, publish }, 'application/json', { 'X-CMS-Revision': revision });
  const isNew = !Object.hasOwn(entries, slug);
  entries[slug] = { draft, state: _state, published: publish || entries[slug]?.published || false,
    published_in_menu: publish
      ? draft.show_in_menu && !draft.visual_only && ![...sharedPages, 'site.catalogo', 'site.identidade', 'blog'].includes(slug)
      : entries[slug]?.published_in_menu };
  if (editor.dataset.route === route && editor.elements.slug.value.trim() === slug) {
    reportPublication(entries[slug]);
  }
  if (isNew) renderNavigation();
  if (!document.querySelector('#dashboard').hidden) renderDashboard();
  if (creatingFromIndex) {
    newPageSlug = slug;
    if (location.hash === '#nova-pagina' && editor.elements.slug.value.trim() === slug) {
      editor.elements.slug.readOnly = true;
    }
  }
  return true;
}

function renderHeroFields(layoutFields) {
  const container = document.querySelector('#hero-fields');
  container.replaceChildren();
  const mapped = new Set();
  document.querySelector('#hero-editor-page').textContent = contentSchema.pageLabel;
  document.querySelector('#hero-editor-title').textContent = contentSchema.sectionLabel;
  const groups = new Map();
  for (const field of contentSchema.fields) {
    const binding = layoutFields.find(item => item.semantic === field.key);
    if (binding) mapped.add(binding.key);
    const category = field.key.split('.')[2];
    const group = { title: 'Título', cta_primary: 'Botões de ação', cta_secondary: 'Botões de ação',
      visual: 'Ilustração animada' }[category] || 'Conteúdo principal';
    if (!groups.has(group)) {
      const fieldset = make('fieldset', '', container);
      make('legend', group, fieldset);
      groups.set(group, make('div', '', fieldset));
    }
    const label = make('label', field.label, groups.get(group));
    const input = make(field.type === 'textarea' ? 'textarea' : 'input', '', label);
    input.dataset.cmsKey = field.key;
    input.id = 'cms-' + field.key;
    input.maxLength = field.maxLength;
    input.value = homeSemantic[field.key] ?? homeLegacy[field.legacyKey] ??
      binding?.original ?? field.default;
    if (input.tagName === 'TEXTAREA') input.rows = 3;
    if (field.type === 'url') {
      input.inputMode = 'url';
      input.required = true;
    }
    const source = Object.hasOwn(homeSemantic, field.key) ? 'Valor semântico do rascunho.'
      : Object.hasOwn(homeLegacy, field.legacyKey) ? 'Valor legado do rascunho.'
      : 'Valor padrão.';
    const help = make('small', source + ' ' + field.help, label);
    help.id = input.id + '-help';
    input.setAttribute('aria-describedby', help.id);
    input.addEventListener('input', () => {
      input.dataset.edited = 'true';
      if (field.type === 'url') {
        input.setCustomValidity(safeCmsDestination(input.value) ? '' : 'Informe um destino válido.');
      }
    });
  }
  const known = new Set([
    ...layoutFields.map(field => field.key),
    ...contentSchema.fields.map(field => field.legacyKey).filter(Boolean),
  ]);
  const unresolved = Object.keys(homeLegacy).filter(key => !known.has(key)).length;
  const warning = document.querySelector('#hero-legacy-status');
  warning.hidden = !unresolved;
  warning.textContent = unresolved
    ? `${unresolved} valor(es) legado(s) sem campo correspondente foram preservados.` : '';
  return mapped;
}

function reportPublication(entry, localDraft) {
  const route = editor.elements.slug.value;
  const native = (Object.hasOwn(pageCatalog, route) && !sharedPages.includes(route)) ||
    route === 'site.catalogo';
  const view = document.querySelector('#public-page-link');
  view.hidden = !route || sharedPages.includes(route) || route === 'site.identidade' ||
    (!native && !entry?.published);
  if (!view.hidden) {
    const service = solutionCatalog.find(item => route === 'servico-' + item.slug);
    view.href = route === 'site.catalogo' ? '/solucoes' : service
      ? '/solucoes/' + service.slug : '/#' + publicRoute(route);
  }
  document.querySelector('#publication-summary').textContent = [
    entry?.published ? 'Versão do CMS publicada.' : native
      ? 'A página nativa permanece disponível.' : 'Sem publicação do CMS.',
    entry?.published_in_menu ? 'Presente no menu adicional publicado.'
      : entry?.published && !sharedPages.includes(route) && route !== 'site.identidade'
        ? 'Fora do menu adicional publicado.' : '',
    localDraft ? 'Rascunho recuperado deste navegador.'
      : entry?.draft ? 'Rascunho disponível no servidor.' : 'Sem rascunho salvo.',
    entry?.state?.pending ? 'Há alterações pendentes de publicação.' : '',
    entry?.state?.saved_at ? 'Último salvamento ' + new Date(entry.state.saved_at).toLocaleString('pt-BR') + '.' : '',
    entry?.state?.published_at ? 'Última publicação ' + new Date(entry.state.published_at).toLocaleString('pt-BR') + '.' : '',
  ].join(' ');
}

let pageConflictBase = null;
function openPage(route) {
  editor.dataset.route = route;
  editedPage = false;
  const slug = route === 'nova-pagina' ? '' : route;
  const definition = Object.hasOwn(pageCatalog, slug) ? pageCatalog[slug] : {};
  const entry = entries[slug];
  const view = document.querySelector('#public-page-link');
  const publication = document.querySelector('#publication-summary');
  const scope = document.querySelector('#cms-editor-scope');
  const isCatalog = route === 'site.catalogo';
  const isIdentity = route === 'site.identidade';
  const isChannels = route === 'site.canais';
  const service = solutionCatalog.find(item => slug === 'servico-' + item.slug);
  const layoutFields = originalLayouts[slug] || [];
  editor.hidden = isCatalog || isChannels || isIdentity;
  if (isChannels) {
    pageStructure = null;
    pageVisualOnly = false;
    renderPageSections(route, layoutFields);
    view.hidden = true;
    publication.textContent = 'A prévia usa os canais publicados ou o rascunho salvo.';
    return;
  }
  if (definition.layout && !originalLayouts[slug]) {
    editor.hidden = true;
    view.hidden = true;
    publication.textContent = 'Campos do layout indisponíveis. Recarregue para tentar novamente.';
    return;
  }
  const localDraft = readLocal('page:' + route);
  pageConflictBase = localDraft?.base_revision &&
    localDraft.base_revision !== (entry?.state?.revision || 'new') ? localDraft.base_revision : null;
  const draft = localDraft || entry?.draft || {
    title: isCatalog || isIdentity ? headings[route] : definition.title || '',
    layout_text: definition.layout ? {} : null,
    blocks: definition.text || slug === 'sobre' ? [{ text: definition.text || siteSettings?.about || '' }] : [],
  };
  editor.elements.slug.value = draft.slug || slug;
  editor.elements.slug.readOnly = Boolean(slug);
  if (!slug) newPageSlug = '';
  document.querySelector('#cms-editor-title').textContent = service ? 'Conteúdo gerenciado no CMS' : 'Editor de conteúdo';
  scope.hidden = !service && route !== 'nova-pagina';
  scope.textContent = service
    ? 'Os campos abaixo pertencem à versão gerenciada pelo CMS. Publicá-la substitui a página padrão por essa versão.'
    : 'Confira a prévia de rascunho antes de salvar. Use Atualizar prévia após editar.';
  reportPublication(entry, localDraft);
  editor.elements.title.value = draft.title;
  editor.elements.title.closest('label').hidden = sharedPages.includes(slug);
  document.querySelector('#menu-option').hidden = sharedPages.includes(slug);
  editor.elements.show_in_menu.checked = draft.show_in_menu || false;
  blocks.replaceChildren();
  for (const block of draft.blocks) editableBlock(block);
  document.querySelector('#add-block').hidden = sharedPages.includes(slug);
  const layout = document.querySelector('#layout-editor');
  const layoutContainer = document.querySelector('#layout-fields');
  layoutContainer.replaceChildren();
  const layoutToggle = document.querySelector('#use-layout');
  const hero = document.querySelector('#hero-editor');
  homeLegacy = route === 'inicio' ? { ...entry?.draft?.layout_text, ...draft.layout_text } : {};
  pageLegacy = route === 'inicio' ? homeLegacy : { ...entry?.draft?.layout_text, ...draft.layout_text };
  homeSemantic = route === 'inicio'
    ? { ...entry?.draft?.semantic_content, ...draft.semantic_content } : {};
  pageVisual = { ...draft.visual_content };
  pageAppearance = { ...draft.appearance };
  pageStructure = draft.structure || null;
  renderPageSeo(route, draft.seo);
  pageVisualOnly = isCatalog || isIdentity || (draft.visual_only ?? Boolean(!entry && !localDraft &&
    Object.hasOwn(contentSchema?.visual || {}, route)));
  const hasHero = route === contentSchema?.page;
  const mappedHeroFields = hasHero ? renderHeroFields(layoutFields) : new Set();
  document.querySelector('#layout-option').hidden = !layoutFields.length || sharedPages.includes(slug);
  layoutToggle.checked = Boolean(layoutFields.length && (
    draft.layout_enabled ?? Boolean(draft.layout_text || sharedPages.includes(slug))
  ));
  const updateLayout = () => {
    layout.hidden = !layoutToggle.checked;
    hero.hidden = !hasHero || layout.hidden;
    for (const input of hero.querySelectorAll('input, textarea')) input.disabled = hero.hidden;
    document.querySelector('#page-title-label').textContent = layoutToggle.checked ? 'Título no menu' : 'Título';
  };
  updateLayout();
  renderPageSections(route, layoutFields);
  layout.open = false;
  layoutToggle.oninput = updateLayout;
  if (layoutFields.length) {
    for (const { key, original } of layoutFields) {
      if (mappedHeroFields.has(key)) continue;
      const label = make('label', original.length > 110 ? original.slice(0, 107) + '…' : original, layoutContainer);
      const input = make('textarea', original, label);
      input.name = key;
      input.rows = original.length > 130 ? 3 : 1;
      input.maxLength = 4000;
      input.value = pageLegacy[key] ?? original;
      make('small', Object.hasOwn(pageLegacy, key) ? 'Valor legado do rascunho.' : 'Valor padrão.', label);
    }
  }
  document.querySelector('#unpublish').disabled = !entry?.published;
  delete pageStatus.dataset.state;
  pageStatus.textContent = entry?.published
    ? 'Há uma versão publicada. As edições são salvas como rascunho.'
    : 'As edições são salvas como rascunho.';
  pageSave = autosave('page:' + route, pageStatus, snapshot => savePage(snapshot));
  if (localDraft) pageSave.stage(snapshotPage());
}

function stagePage(visual = false) {
  if (visual !== true) pageVisualOnly = false;
  editedPage = true;
  if (editor.dataset.route !== 'nova-pagina' || newPageSlug) pageSave?.stage(snapshotPage());
  else pageStatus.textContent = 'Edição nesta tela. Salve o rascunho para guardar.';
  if (visual !== true && !previewPanel.hidden && previewVersion.value === 'draft') {
    previewStatus.textContent = 'Rascunho alterado. Use Atualizar prévia para conferir.';
  }
}

function previewDraftFor(route) {
  if (route === 'site.canais') return null;
  if (route === 'nova-pagina' && editor.dataset.route === route) {
    const { route: _route, slug: _slug, base_revision: _base, ...draft } = snapshotPage();
    return { ...draft, title: draft.title || 'Nova página' };
  }
  if (editor.dataset.route === route && (editedPage || readLocal('page:' + route) ||
      (inVisualEdit && entries[route]?.draft))) {
    const { route: _route, slug: _slug, base_revision: _base, ...draft } = snapshotPage();
    return draft;
  }
  return entries[route]?.draft || null;
}

function contextualBlock(key) {
  const match = /^managed\.block\.([0-9a-f]{32})\.(heading|text)$/.exec(key);
  if (!match) return null;
  const block = [...blocks.children].find(node => node.dataset.visualBlock === match[1]);
  return block?.querySelector('[name="' + match[2] + '"]') || null;
}

function setContextValue(key, value) {
  if (key === 'managed.title') {
    editor.elements.title.value = value;
  } else if (key.startsWith('home.hero.')) {
    homeSemantic[key] = value;
    const field = [...document.querySelectorAll('#hero-fields [data-cms-key]')].find(input => input.dataset.cmsKey === key);
    if (field) field.value = value;
  } else if (contextualBlock(key)) {
    contextualBlock(key).value = value;
  } else {
    pageVisual = { ...pageVisual, [key]: value };
  }
  stagePage(true);
}

function setContextAppearance(key, style) {
  pageAppearance = { ...pageAppearance };
  if (Object.keys(style).length) pageAppearance[key] = style;
  else delete pageAppearance[key];
  stagePage(true);
}

editor.addEventListener('input', event => {
  if (event.target.type !== 'file') stagePage();
});
document.querySelector('#add-block').onclick = () => {
  if (blocks.children.length >= 50) {
    pageStatus.textContent = 'Esta página já tem 50 blocos.';
    return;
  }
  editableBlock();
  blocks.lastElementChild.querySelector('input').focus();
  stagePage();
};
blocks.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const block = button.closest('fieldset');
  if (button.dataset.action === 'up') block.previousElementSibling?.before(block);
  if (button.dataset.action === 'down') block.nextElementSibling?.after(block);
  if (button.dataset.action === 'block') block.remove();
  if (button.dataset.action === 'library') {
    chooseMedia(item => {
      if (!block.isConnected) return;
      block.dataset.image = item.id;
      block.querySelector('[name="alt"]').value = item.alt || '';
      showImage(block);
      stagePage(true);
      refreshPreview();
    });
    return;
  }
  if (button.dataset.action === 'image') {
    block.dataset.image = '';
    showImage(block);
  }
  stagePage();
});

let imageUploads = 0;
blocks.addEventListener('change', async event => {
  const input = event.target;
  if (input.type !== 'file' || !input.files.length) return;
  const block = input.closest('fieldset');
  const file = input.files[0];
  const indicator = block.querySelector('.image-status');
  imageUploads++;
  input.disabled = true;
  indicator.textContent = 'Enviando imagem…';
  try {
    const image = await uploadMedia(file);
    if (!block.isConnected) return;
    block.dataset.image = image.id;
    input.value = '';
    showImage(block);
    stagePage();
  } catch (error) {
    indicator.textContent = error.message;
  } finally {
    input.disabled = false;
    imageUploads--;
    if (!imageUploads && pendingScreen) showScreen();
  }
});

let publishingPage = false;
editor.addEventListener('submit', event => event.preventDefault());
async function publishEditorPage(button) {
  if (!pageSave) return;
  if (!editor.reportValidity()) return;
  if (publishingPage || imageUploads) return;
  publishingPage = true;
  const active = pageSave;
  const snapshot = snapshotPage();
  button.disabled = true;
  editor.inert = true;
  visualPanel.inert = true;
  try {
    if (!await active.flush()) throw new Error('Resolva a sincronização do rascunho antes de publicar.');
    const { route, slug, base_revision, ...candidate } = snapshot;
    if (!await reviewPublication(slug, candidate)) return;
    if (!await savePage(snapshot, true)) throw new Error('Preencha o título e o endereço.');
    if (slug === 'site.identidade') refreshAdminBrand();
    if (pageSave === active &&
        JSON.stringify(snapshot) === JSON.stringify({ ...snapshotPage(), base_revision: snapshot.base_revision })) {
      document.querySelector('#unpublish').disabled = false;
      pageStatus.textContent = slug === 'site.identidade' ? 'Identidade visual publicada.' : 'Página publicada.';
      if (!previewPanel.hidden) refreshPreview();
    }
  } catch (error) {
    if (pageSave === active) pageStatus.textContent = error.message;
  } finally {
    button.disabled = false;
    editor.inert = false;
    visualPanel.inert = false;
    publishingPage = false;
  }
}
document.querySelector('#publish-page').onclick = event => publishEditorPage(event.currentTarget);
document.querySelector('#unpublish').onclick = async event => {
  if (publishingPage || !confirm('Retirar a versão publicada pelo painel?')) return;
  const active = pageSave;
  const slug = editor.elements.slug.value;
  const button = event.currentTarget;
  publishingPage = true;
  button.disabled = true;
  try {
    if (!await active.flush()) throw new Error('Resolva a sincronização do rascunho antes de retirar a publicação.');
    const { _state } = await adminRequest('cms/admin/pages/' + slug + '/unpublish', 'POST',
      undefined, 'application/json', { 'X-CMS-Revision': entries[slug]?.state?.revision || 'new' });
    entries[slug].published = false;
    entries[slug].published_in_menu = false;
    entries[slug].state = _state;
    if (pageSave === active) {
      reportPublication(entries[slug]);
      pageStatus.textContent = 'Publicação retirada.';
      if (!previewPanel.hidden) refreshPreview();
    }
  } catch (error) {
    if (pageSave === active) {
      button.disabled = false;
      pageStatus.textContent = error.message;
    }
  } finally {
    publishingPage = false;
  }
};

function showScreen() {
  if (imageUploads) {
    pendingScreen = true;
    pageStatus.textContent = 'Aguardando o envio da imagem para abrir a próxima tela…';
    return;
  }
  pendingScreen = false;
  pageSave?.flush();
  pageSave = null;
  collectionSave?.flush();
  collectionSave = null;
  collectionRevision++;
  const [rawRoute, itemId] = location.hash.slice(1).split('/');
  const globalSeo = rawRoute === 'site.seo' && itemId === 'global';
  const route = globalSeo ? 'site.identidade' : rawRoute || 'painel';
  const isPage = Object.hasOwn(pageCatalog, route) || Object.hasOwn(entries, route) ||
    route === 'nova-pagina' || route === 'site.catalogo' || route === 'site.identidade';
  const showDashboard = !isPage && !['conta', 'site.configuracoes', 'site.canais', 'site.midia', 'site.seo'].includes(route);
  document.querySelector('#dashboard').hidden = !showDashboard;
  if (showDashboard) renderDashboard();
  document.querySelector('#account-panel').hidden = route !== 'conta';
  document.querySelector('#contact-panel').hidden = !['site.canais', 'site.configuracoes'].includes(route);
  document.querySelector('#page-tools').hidden = !isPage && route !== 'site.canais';
  document.querySelector('#identity-brand-tools').hidden = route !== 'site.identidade';
  const brandLink = document.querySelector('#shared-brand-link');
  const saveNew = document.querySelector('#save-new-page');
  saveNew.hidden = route !== 'nova-pagina';
  saveNew.onclick = async () => {
    if (!editor.reportValidity()) return;
    pageSave?.stage(snapshotPage());
    await pageSave?.flush();
  };
  document.querySelector('#page-channel-link').hidden = !['contato', 'agendar'].includes(route);
  brandLink.hidden = !sharedPages.includes(route);
  if (!brandLink.hidden) brandLink.href =
    '#site.identidade/' + (route === 'cabecalho-site' ? 'logo-header' : 'logo-footer');
  document.querySelector('#page-tools-title').textContent =
    route === 'site.identidade' ? 'Arquivos da marca' : 'Conteúdo da página';
  document.querySelector('#visual-publish').textContent =
    route === 'site.identidade' ? 'Publicar identidade visual' : 'Publicar página';
  collectionPanel.hidden = route !== 'blog' && route !== 'cases';
  const title = document.querySelector('#screen-title');
  title.textContent = Object.hasOwn(headings, route) ? headings[route]
    : solutionCatalog.find(item => route === 'servico-' + item.slug)?.title ||
      (Object.hasOwn(pageCatalog, route) ? pageCatalog[route].title : entries[route]?.draft?.title || headings.painel);
  markActive();
  navigationToggle.setAttribute('aria-expanded', 'false');
  if (globalSeo) openSeoOnNavigate = true;
  if (isPage || route === 'site.canais') openPage(route);
  if (globalSeo) {
    title.textContent = 'Padrões globais de SEO';
    document.querySelector('#page-tools').hidden = true;
  }
  if (!isPage) seoPanel.hidden = true;
  seoDirectory.hidden = route !== 'site.seo';
  if (route === 'site.seo') {
    title.textContent = 'Configurações de SEO';
    renderSeoDirectory();
  }
  document.querySelector('#media-screen').hidden = route !== 'site.midia';
  historyPanel.hidden = !isPage && !['site.canais', 'site.midia'].includes(route);
  historyPanel.open = false;
  if (route === 'site.midia') { moveLibrary(); loadMedia(); }
  if (route === 'site.identidade' && identityBrandTargets.some(([key]) => key === itemId)) {
    identityGroup = itemId;
  }
  openPagePreview(globalSeo ? 'site.seo' : route);
  if (route === 'site.identidade' && !globalSeo) renderIdentityBrandTools();
  const tools = document.querySelector('#editor-shortcuts');
  tools.hidden = !isPage || globalSeo;
  for (const button of tools.querySelectorAll('button')) {
    const target = document.getElementById(button.dataset.editorJump);
    button.hidden = target.hidden;
    button.onclick = () => {
      if (target instanceof HTMLDetailsElement) target.open = true;
      target.tabIndex = -1;
      target.focus();
      target.scrollIntoView({ block: 'start' });
    };
  }
  if (!collectionPanel.hidden) loadCollection(route, itemId, collectionRevision);
  title.focus();
}

document.querySelector('#skip-admin-navigation').onclick = event => {
  event.preventDefault();
  document.querySelector('#screen-title').focus();
};

async function startWorkspace(email) {
  storagePrefix = 'assetto:' + email + ':';
  const results = await Promise.allSettled([
    adminRequest('cms/admin/pages'),
    adminRequest('site'),
    fetch('/', { cache: 'no-store' }).then(response => {
      if (!response.ok) throw new Error('Layout indisponível.');
      return response.text();
    }),
    fetch(apiBase + '/api/cms/schema').then(response => {
      if (!response.ok) throw new Error('Schema do CMS indisponível.');
      return response.json();
    }),
  ]);
  if (results[0].status === 'rejected') {
    authStatus.textContent = results[0].reason.message;
    return;
  }
  entries = Object.assign(Object.create(null), results[0].value);
  siteSettings = results[1].value;
  if (results[2].status === 'fulfilled') {
    const source = new DOMParser().parseFromString(results[2].value, 'text/html');
    for (const [slug, item] of Object.entries(pageCatalog)) {
      const root = item.layout && source.querySelector(item.layout);
      if (root) originalLayouts[slug] = getLayoutBindings(root).fields;
    }
  }
  contentSchema = results[3].status === 'fulfilled' ? results[3].value : null;
  if (!siteSettings || results[2].status === 'rejected' || !contentSchema) {
    authStatus.textContent = 'Parte do conteúdo está indisponível. Recarregue para tentar novamente.';
  }
  await setupChannels();
  renderNavigation();
  showScreen();
  window.addEventListener('hashchange', showScreen);
}

window.addEventListener('beforeunload', event => {
  if (!imageUploads) return;
  event.preventDefault();
  event.returnValue = '';
});
window.addEventListener('online', flushWorkspace);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushWorkspace();
});

const commonArticleFields = [
  ['slug', 'Endereço', 200, true],
  ['title', 'Título', 220, true],
  ['content_markdown', 'Conteúdo', 100000, true],
  ['cover_image_url', 'Endereço da imagem de capa', 500],
  ['seo_title', 'Título SEO', 100], ['seo_description', 'Descrição SEO', 300],
  ['seo_canonical', 'Caminho canônico', 200], ['seo_index', 'Indexação', 5],
  ['seo_share_title', 'Título de compartilhamento', 100],
  ['seo_share_description', 'Descrição de compartilhamento', 300],
  ['seo_image_id', 'Imagem de compartilhamento', 32],
];
const articleFields = {
  blog: [...commonArticleFields, ['excerpt', 'Resumo', 400, true], ['author_name', 'Autor', 120]],
  cases: [...commonArticleFields, ['summary', 'Resumo', 400, true], ['client_name', 'Cliente', 160],
    ['service_category', 'Categoria de serviço', 160, true], ['result_metric_label', 'Indicador de resultado', 120],
    ['result_metric_value', 'Valor do indicador', 60]],
};
let collectionSave;

async function loadCollection(kind, itemId, revision) {
  collectionPanel.replaceChildren();
  const isBlog = kind === 'blog';
  const noun = isBlog ? 'artigo' : 'case';
  make('h2', isBlog ? 'Artigos' : 'Cases', collectionPanel);
  const feedback = make('p', 'Carregando…', collectionPanel);
  feedback.setAttribute('role', 'status');
  try {
    const [items, drafts] = await Promise.all([
      adminRequest(kind + '/admin/all'),
      adminRequest('cms/admin/article-drafts/' + kind),
    ]);
    if (revision !== collectionRevision) return;
    feedback.textContent = '';
    const list = make('ul', '', collectionPanel);
    list.className = 'collection-list';
    const id = () => crypto.randomUUID().replaceAll('-', '');
    navLink('Novo ' + noun, '#' + kind + '/' + id(), make('li', '', list)).className = 'collection-create';
    const records = new Map(items.map(item => [item.id.replaceAll('-', ''), item]));
    for (const key of new Set([...records.keys(), ...Object.keys(drafts), ...localArticleIds(kind)])) {
      const record = records.get(key);
      const title = readLocal(kind + ':' + key)?.title || drafts[key]?.fields.title
        || record?.title || 'Rascunho sem título';
      const link = navLink(title, '#' + kind + '/' + key, make('li', '', list));
      if (key === itemId) link.setAttribute('aria-current', 'page');
      const draft = Boolean(drafts[key] || readLocal(kind + ':' + key));
      make('span', record?.published ? (draft ? 'Publicado · com rascunho' : 'Publicado') : 'Rascunho', link)
        .className = 'collection-state';
    }
    if (!records.size && !Object.keys(drafts).length && !localArticleIds(kind).length) {
      make('p', 'Nenhum conteúdo nesta coleção. Use o botão acima para começar.', collectionPanel);
    }
    if (!/^[a-f0-9]{32}$/.test(itemId || '')) return;
    let record = records.get(itemId);
    const localKey = kind + ':' + itemId;
    const initial = readLocal(localKey) || drafts[itemId]?.fields || record ||
      (isBlog ? { author_name: 'Equipe Assetto' } : {});
    const form = make('form', '', collectionPanel);
    const allowed = articleFields[kind];
    for (const [name, caption, limit, required] of allowed) {
      const label = make('label', caption, form);
      const input = make(name === 'seo_index' ? 'select' :
        limit > 220 && name !== 'cover_image_url' ? 'textarea' : 'input', '', label);
      if (name === 'seo_index') {
        for (const [value, text] of [['', 'Usar padrão'], ['true', 'Permitir indexação'], ['false', 'Não indexar']]) {
          make('option', text, input).value = value;
        }
      }
      input.name = name;
      input.maxLength = limit;
      input.required = Boolean(required);
      input.value = initial[name] || '';
      if (required) input.minLength = name === 'content_markdown' ? 1 : 2;
      if (input.tagName === 'TEXTAREA') input.rows = name === 'content_markdown' ? 9 : 3;
      if (['cover_image_url', 'seo_image_id'].includes(name)) {
        if (name === 'seo_image_id') input.readOnly = true;
        mediaButton(form, name === 'seo_image_id' ? 'Selecionar imagem de compartilhamento' :
          'Selecionar capa da biblioteca', () => chooseMedia(item => {
          if (!input.isConnected) return;
          input.value = name === 'seo_image_id' ? item.id : '/api/cms/images/' + item.id;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }));
        if (name === 'seo_image_id') mediaButton(form, 'Remover imagem de compartilhamento', () => {
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }
      if (name === 'slug') {
        input.pattern = '[a-z0-9]+(?:\\x2D[a-z0-9]+)*';
        input.readOnly = Boolean(record);
      }
    }
    const actions = make('div', '', form);
    actions.className = 'editor-actions';
    const publish = make('button', record?.published ? 'Publicar alterações' : 'Publicar ' + noun, actions);
    publish.type = 'button';
    const withdraw = make('button', 'Retirar do ar', actions);
    withdraw.type = 'button';
    withdraw.className = 'secondary';
    withdraw.hidden = !record?.published;
    const status = make('p', 'As edições são salvas como rascunho.', form);
    status.className = 'editor-status';
    status.setAttribute('role', 'status');
    const visibility = make('p', '', form);
    const publicLink = make('a', 'Abrir URL pública', form);
    publicLink.target = '_blank';
    publicLink.rel = 'noopener';
    const reportVisibility = () => {
      const visible = Boolean(record?.published && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.slug));
      visibility.textContent = visible
        ? 'Disponível na listagem pública de ' + (isBlog ? 'Blog.' : 'Cases.')
        : 'Este item ainda não aparece na listagem pública.';
      publicLink.hidden = !visible;
      if (visible) publicLink.href = '/' + kind + '/' + record.slug;
    };
    reportVisibility();
    const endpoint = 'cms/admin/article-drafts/' + kind + '/' + itemId;
    const scope = 'article:' + kind + ':' + itemId;
    const historyData = await adminRequest('cms/admin/history/' + scope);
    if (revision !== collectionRevision || !form.isConnected) return;
    let articleRevision = historyData.state.revision;
    let hasSavedArticle = Boolean(record || drafts[itemId]);
    const baseRevision = readLocal(localKey) ? readLocal(localKey + ':revision') : null;
    const headers = () => ({ 'X-CMS-Revision': baseRevision && baseRevision !== historyData.state.revision
      ? baseRevision : articleRevision });
    const snapshot = () => Object.fromEntries(allowed.map(([name]) => [name, form.elements[name].value]));
    mediaButton(actions, 'Pré-visualizar conteúdo', () => previewArticle(kind, snapshot()));
    const saver = autosave(localKey, status, async fields => {
      const { _state } = await adminRequest(endpoint, 'PUT', { fields }, 'application/json', headers());
      articleRevision = _state.revision;
      hasSavedArticle = true;
      try { localStorage.setItem(storagePrefix + localKey + ':revision', JSON.stringify(articleRevision)); } catch {}
      return true;
    });
    collectionSave = saver;
    mediaButton(actions, 'Salvar rascunho', () => {
      saver.stage(snapshot());
      return saver.flush();
    });
    form.addEventListener('input', () => {
      if (!hasSavedArticle) {
        status.textContent = 'Edição nesta tela. Salve o rascunho para guardar.';
        return;
      }
      try { localStorage.setItem(storagePrefix + localKey + ':revision', JSON.stringify(headers()['X-CMS-Revision'])); } catch {}
      saver.stage(snapshot());
    });
    if (hasSavedArticle && readLocal(localKey)) saver.stage(snapshot());
    form.addEventListener('submit', event => event.preventDefault());
    publish.onclick = async () => {
      if (!form.reportValidity()) return;
      form.inert = true;
      publish.disabled = true;
      withdraw.disabled = true;
      const fields = snapshot();
      try {
        if (!await saver.flush()) throw new Error('Resolva a sincronização antes de publicar.');
        if (!await reviewPublication(scope, { fields })) return;
        record = await adminRequest('cms/admin/article-publications/' + kind + '/' + itemId, 'PUT',
          { fields }, 'application/json', headers());
        hasSavedArticle = true;
        articleRevision = record._state.revision;
        form.elements.slug.readOnly = true;
        withdraw.hidden = false;
        publish.textContent = 'Publicar alterações';
        reportVisibility();
        status.textContent = 'Alterações publicadas.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        publish.disabled = false;
        withdraw.disabled = false;
        form.inert = false;
      }
    };
    withdraw.onclick = async () => {
      if (!confirm('Retirar este ' + noun + ' do ar?')) return;
      withdraw.disabled = true;
      publish.disabled = true;
      try {
        if (!await saver.flush()) throw new Error('Resolva a sincronização antes de retirar do ar.');
        const result = await adminRequest('cms/admin/article-publications/' + kind + '/' + itemId,
          'DELETE', undefined, 'application/json', headers());
        articleRevision = result._state.revision;
        withdraw.hidden = true;
        if (record) record.published = false;
        reportVisibility();
        publish.textContent = 'Publicar ' + noun;
        status.textContent = 'Publicação retirada. O rascunho continua disponível.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        withdraw.disabled = false;
        publish.disabled = false;
      }
    };
  } catch (error) {
    if (revision === collectionRevision) feedback.textContent = error.message;
  }
}
