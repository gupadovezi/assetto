const editor = document.querySelector('#page-editor');
const blocks = document.querySelector('#blocks');
const pageStatus = document.querySelector('#page-status');
const nav = document.querySelector('#admin-nav');
const contactForm = document.querySelector('#site-settings');
const collectionPanel = document.querySelector('#collection-panel');
const headings = { painel: 'Painel', conta: 'Minha conta', 'nova-pagina': 'Nova página' };
const mainPages = ['inicio', 'sobre', 'setores', 'cases', 'blog', 'contato', 'agendar'];
const sharedPages = ['cabecalho-site', 'rodape-site'];
let entries = {};
let originalLayouts = {};
let contentSchema;
let homeLegacy = {};
let homeSemantic = {};
let siteSettings;
let storagePrefix;
let pageSave;
let collectionRevision = 0;
const writes = new Map();
const statusOwners = new WeakMap();
const contactFields = ['email', 'phone'];
let contactSave;
let newPageSlug = '';
let pendingScreen = false;

async function flushWorkspace() {
  await Promise.all([pageSave?.flush(), collectionSave?.flush(), contactSave?.flush()]);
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

async function adminRequest(endpoint, method = 'GET', body, type = 'application/json') {
  const response = await fetch(apiBase + '/api/' + endpoint, {
    method, cache: 'no-store', headers: { ...adminHeaders(), 'Content-Type': type },
    body: type === 'application/json' && body !== undefined ? JSON.stringify(body) : body,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('Sessão expirada. Entre novamente.');
    throw new Error(typeof error.detail === 'string' ? error.detail : 'Confira os campos e tente novamente.');
  }
  return response.json();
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
  const report = message => {
    if (statusOwners.get(status) === owner) status.textContent = message;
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
          report('Salvo automaticamente.');
        } else {
          report('Preencha os campos obrigatórios para sincronizar o rascunho.');
        }
        return saved;
      } catch (error) {
        if (latest === snapshot) {
          dirty = true;
          report('Sincronização pendente. ' + error.message);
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
  };
}

function renderNavigation() {
  const groups = [
    ['', ['painel']],
    ['Páginas do site', mainPages],
    ['Serviços', Object.keys(pageCatalog).filter(key => key.startsWith('servico-'))],
    ['Elementos do site', sharedPages],
    ['Páginas adicionais', [...Object.keys(entries).filter(key => !Object.hasOwn(pageCatalog, key)), 'nova-pagina']],
    ['', ['conta']],
  ];
  nav.replaceChildren();
  const dashboard = document.querySelector('#dashboard');
  dashboard.replaceChildren();
  for (const [label, keys] of groups) {
    if (label) make('p', label, nav).className = 'nav-label';
    const group = label ? make('div', '', dashboard) : null;
    if (group) make('h2', label, group);
    const grid = group && make('div', '', group);
    if (grid) grid.className = 'dashboard-grid';
    for (const key of keys) {
      const title = Object.hasOwn(pageCatalog, key) ? pageCatalog[key].title : entries[key]?.draft?.title || headings[key];
      navLink(title, '#' + key, nav);
      if (grid) navLink(title, '#' + key, grid).className = 'dashboard-card';
    }
  }
  markActive();
}

function markActive() {
  const active = location.hash || '#painel';
  for (const link of nav.querySelectorAll('a')) {
    if (link.hash === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function publicRoute(slug) {
  if (slug.startsWith('servico-') && Object.hasOwn(pageCatalog, slug)) return 'servicos/' + slug.slice(8);
  return mainPages.includes(slug) ? slug : 'pagina/' + slug;
}

function editableBlock(data = {}) {
  const fieldset = document.createElement('fieldset');
  fieldset.dataset.image = data.image_id || '';
  fieldset.innerHTML = `
    <legend>Bloco de conteúdo</legend>
    <label>Título do bloco <input name="heading" maxlength="180"></label>
    <label>Texto <textarea name="text" rows="4" maxlength="10000"></textarea></label>
    <label>Imagem <input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
    <label>Descrição da imagem <input name="alt" maxlength="350"></label>
    <p class="image-status"></p>
    <div class="editor-actions"><button type="button" class="secondary" data-action="up">Subir</button>
    <button type="button" class="secondary" data-action="down">Descer</button>
    <button type="button" class="secondary" data-action="image">Remover imagem</button>
    <button type="button" class="secondary" data-action="block">Remover bloco</button></div>`;
  for (const key of ['heading', 'text', 'alt']) fieldset.querySelector(`[name="${key}"]`).value = data[key] || '';
  if (data.image_id) showImage(fieldset);
  blocks.append(fieldset);
}

function showImage(fieldset) {
  const status = fieldset.querySelector('.image-status');
  status.replaceChildren();
  if (!fieldset.dataset.image) return;
  const image = make('img', '', status);
  image.src = apiBase + '/api/cms/images/' + fieldset.dataset.image;
  image.alt = fieldset.querySelector('[name="alt"]').value;
}

function snapshotPage() {
  const layout = document.querySelector('#layout-editor');
  const isHome = editor.dataset.route === 'inicio';
  const legacy = isHome ? { ...homeLegacy } : {};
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
    title: editor.elements.title.value.trim(),
    show_in_menu: editor.elements.show_in_menu.checked,
    layout_text: isHome || !layout.hidden ? legacy : null,
    ...(isHome ? { layout_enabled: !layout.hidden, semantic_content: semantic } : {}),
    blocks: [...blocks.children].map(block => ({
      ...Object.fromEntries(['heading', 'text', 'alt'].map(name => [name, block.querySelector(`[name="${name}"]`).value.trim()])),
      image_id: block.dataset.image || null,
    })),
  };
}

async function savePage(snapshot, publish = false) {
  const { slug, route, ...content } = snapshot;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100 || !content.title) return false;
  if (Object.hasOwn(headings, slug)) throw new Error('Esse endereço é reservado ao painel.');
  if (publish && content.blocks.some(block => block.image_id && !block.alt)) {
    throw new Error('Informe a descrição da imagem.');
  }
  const creatingFromIndex = route === 'nova-pagina';
  if (creatingFromIndex && Object.hasOwn(pageCatalog, slug)) throw new Error('Esse endereço pertence a uma página do site.');
  if (creatingFromIndex && Object.hasOwn(entries, slug) && newPageSlug !== slug) {
    throw new Error('Já existe uma página com esse endereço.');
  }
  const draft = await adminRequest('cms/admin/pages/' + slug, 'PUT', { ...content, publish });
  const isNew = !Object.hasOwn(entries, slug);
  entries[slug] = { draft, published: publish || entries[slug]?.published || false };
  if (isNew) renderNavigation();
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
  for (const field of contentSchema.fields) {
    const exact = layoutFields.find(item => item.key === field.legacyKey &&
      item.semantic === field.key && item.original === field.default);
    if (exact) mapped.add(exact.key);
    const label = make('label', field.label, container);
    const input = make(field.type === 'textarea' ? 'textarea' : 'input', '', label);
    input.dataset.cmsKey = field.key;
    input.id = 'cms-' + field.key;
    input.maxLength = field.maxLength;
    input.value = homeSemantic[field.key] ?? (exact && homeLegacy[exact.key]) ??
      layoutFields.find(item => item.semantic === field.key)?.original ?? field.default;
    if (input.tagName === 'TEXTAREA') input.rows = 3;
    if (field.type === 'url') {
      input.inputMode = 'url';
      input.required = true;
    }
    const help = make('small', field.help, label);
    help.id = input.id + '-help';
    input.setAttribute('aria-describedby', help.id);
    input.addEventListener('input', () => {
      input.dataset.edited = 'true';
      if (field.type === 'url') {
        input.setCustomValidity(safeCmsDestination(input.value) ? '' : 'Informe um destino válido.');
      }
    });
  }
  const known = new Set(layoutFields.map(field => field.key));
  const unresolved = Object.keys(homeLegacy).filter(key => !known.has(key)).length;
  const warning = document.querySelector('#hero-legacy-status');
  warning.hidden = !unresolved;
  warning.textContent = unresolved
    ? `${unresolved} valor(es) legado(s) sem campo correspondente foram preservados.` : '';
  return mapped;
}

function openPage(route) {
  editor.dataset.route = route;
  const slug = route === 'nova-pagina' ? '' : route;
  const definition = Object.hasOwn(pageCatalog, slug) ? pageCatalog[slug] : {};
  const entry = entries[slug];
  if (definition.layout && !originalLayouts[slug]) {
    document.querySelector('#page-tools').hidden = true;
    return;
  }
  const layoutFields = originalLayouts[slug] || [];
  const localDraft = readLocal('page:' + route);
  const draft = localDraft || entry?.draft || {
    title: definition.title || '',
    layout_text: definition.layout ? {} : null,
    blocks: definition.text || slug === 'sobre' ? [{ text: definition.text || siteSettings?.about || '' }] : [],
  };
  editor.elements.slug.value = draft.slug || slug;
  editor.elements.slug.readOnly = Boolean(slug);
  if (!slug) newPageSlug = '';
  const view = document.querySelector('#public-page-link');
  view.hidden = !slug || sharedPages.includes(slug);
  view.href = '/#' + publicRoute(slug);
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
  homeSemantic = route === 'inicio'
    ? { ...entry?.draft?.semantic_content, ...draft.semantic_content } : {};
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
      input.value = (route === 'inicio' ? homeLegacy[key] : draft.layout_text?.[key]) ?? original;
    }
  }
  document.querySelector('#unpublish').disabled = !entry?.published;
  pageStatus.textContent = entry?.published
    ? 'Há uma versão publicada. As edições são salvas como rascunho.'
    : 'As edições são salvas como rascunho.';
  pageSave = autosave('page:' + route, pageStatus, snapshot => savePage(snapshot));
  if (localDraft) pageSave.stage(snapshotPage());
}

function stagePage() {
  pageSave?.stage(snapshotPage());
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
    if (file.size > 2 * 1024 * 1024) throw new Error('Selecione uma imagem de até 2 MB.');
    const image = await adminRequest('cms/admin/images', 'POST', file, file.type);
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
document.querySelector('#publish-page').onclick = async event => {
  if (!editor.reportValidity()) return;
  const button = event.currentTarget;
  if (publishingPage || imageUploads) return;
  publishingPage = true;
  const active = pageSave;
  const snapshot = snapshotPage();
  button.disabled = true;
  editor.inert = true;
  try {
    await active.flush();
    if (!await savePage(snapshot, true)) throw new Error('Preencha o título e o endereço.');
    if (pageSave === active && JSON.stringify(snapshot) === JSON.stringify(snapshotPage())) {
      document.querySelector('#unpublish').disabled = false;
      pageStatus.textContent = 'Página publicada.';
    }
  } catch (error) {
    if (pageSave === active) pageStatus.textContent = error.message;
  } finally {
    button.disabled = false;
    editor.inert = false;
    publishingPage = false;
  }
};
document.querySelector('#unpublish').onclick = async event => {
  if (publishingPage || !confirm('Retirar a versão publicada pelo painel?')) return;
  const active = pageSave;
  const slug = editor.elements.slug.value;
  const button = event.currentTarget;
  publishingPage = true;
  button.disabled = true;
  try {
    await active.flush();
    await adminRequest('cms/admin/pages/' + slug + '/unpublish', 'POST');
    entries[slug].published = false;
    if (pageSave === active) pageStatus.textContent = 'Publicação retirada.';
  } catch (error) {
    if (pageSave === active) {
      button.disabled = false;
      pageStatus.textContent = error.message;
    }
  } finally {
    publishingPage = false;
  }
};

function setupContact() {
  if (!siteSettings) {
    contactForm.hidden = true;
    return;
  }
  const status = contactForm.querySelector('[role="status"]');
  contactSave = autosave('contact', status, async data => {
    const email = document.createElement('input');
    email.type = 'email';
    email.required = true;
    email.value = data.email;
    if (!email.checkValidity() || !/^[0-9+(). -]{0,40}$/.test(data.phone)) return false;
    siteSettings = await adminRequest('site', 'PUT', { ...siteSettings, ...data });
    return true;
  });
  const saved = readLocal('contact');
  for (const field of contactFields) contactForm.elements[field].value = (saved || siteSettings)[field];
  if (saved) contactSave.stage(saved);
  contactForm.addEventListener('input', () => contactSave.stage(
    Object.fromEntries(contactFields.map(field => [field, contactForm.elements[field].value.trim()]))
  ));
  contactForm.addEventListener('submit', event => {
    event.preventDefault();
    contactSave.flush();
  });
}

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
  const route = rawRoute || 'painel';
  const isPage = Object.hasOwn(pageCatalog, route) || Object.hasOwn(entries, route) || route === 'nova-pagina';
  document.querySelector('#dashboard').hidden = isPage || route === 'conta';
  document.querySelector('#account-panel').hidden = route !== 'conta';
  document.querySelector('#contact-panel').hidden = route !== 'contato';
  document.querySelector('#page-tools').hidden = !isPage;
  collectionPanel.hidden = route !== 'blog' && route !== 'cases';
  const title = document.querySelector('#screen-title');
  title.textContent = Object.hasOwn(headings, route) ? headings[route]
    : Object.hasOwn(pageCatalog, route) ? pageCatalog[route].title : entries[route]?.draft?.title || headings.painel;
  markActive();
  if (isPage) openPage(route);
  if (!collectionPanel.hidden) loadCollection(route, itemId, collectionRevision);
  title.focus();
}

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
  setupContact();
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
    const list = make('div', '', collectionPanel);
    list.className = 'collection-list';
    const id = () => crypto.randomUUID().replaceAll('-', '');
    navLink('Novo ' + noun, '#' + kind + '/' + id(), list);
    const records = new Map(items.map(item => [item.id.replaceAll('-', ''), item]));
    for (const key of new Set([...records.keys(), ...Object.keys(drafts), ...localArticleIds(kind)])) {
      const record = records.get(key);
      const title = readLocal(kind + ':' + key)?.title || drafts[key]?.fields.title
        || record?.title || 'Rascunho sem título';
      navLink(title + (record?.published ? '' : ' · Rascunho'), '#' + kind + '/' + key, list);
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
      const input = make(limit > 220 && name !== 'cover_image_url' ? 'textarea' : 'input', '', label);
      input.name = name;
      input.maxLength = limit;
      input.required = Boolean(required);
      input.value = initial[name] || '';
      if (required) input.minLength = name === 'content_markdown' ? 1 : 2;
      if (input.tagName === 'TEXTAREA') input.rows = name === 'content_markdown' ? 9 : 3;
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
    status.setAttribute('role', 'status');
    const endpoint = 'cms/admin/article-drafts/' + kind + '/' + itemId;
    const snapshot = () => Object.fromEntries(allowed.map(([name]) => [name, form.elements[name].value]));
    const saver = autosave(localKey, status, async fields => {
      await adminRequest(endpoint, 'PUT', { fields });
      return true;
    });
    collectionSave = saver;
    form.addEventListener('input', () => saver.stage(snapshot()));
    if (readLocal(localKey)) saver.stage(snapshot());
    form.addEventListener('submit', event => event.preventDefault());
    publish.onclick = async () => {
      if (!form.reportValidity()) return;
      form.inert = true;
      publish.disabled = true;
      withdraw.disabled = true;
      const fields = snapshot();
      try {
        await saver.flush();
        record = await adminRequest('cms/admin/article-publications/' + kind + '/' + itemId, 'PUT', { fields });
        form.elements.slug.readOnly = true;
        withdraw.hidden = false;
        publish.textContent = 'Publicar alterações';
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
        await adminRequest(kind + '/admin/' + record.id, 'PATCH', { published: false });
        withdraw.hidden = true;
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
