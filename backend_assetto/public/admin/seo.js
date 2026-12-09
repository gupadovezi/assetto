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
    const link = navLink(label, route === 'site.identidade' ? '#site.seo/global' : '#' + route,
      make('p', '', target));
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
  const global = route === 'site.identidade';
  const effective = make('p', '', seoFields);
  const social = make('p', '', seoFields);
  const notice = make('small', global
    ? 'Páginas com um valor próprio mantêm esse valor.'
    : 'Em branco, usa o padrão global publicado ou o valor original da página.', seoFields);
  let inherited = {};
  const refresh = () => {
    const title = pageSeo.title || inherited.title || editor.elements.title.value || 'ASSETTO';
    const description = pageSeo.description || inherited.description || '';
    effective.textContent = 'Prévia de busca · ' + title + (description ? ' · ' + description : '');
    social.textContent = 'Prévia social · ' +
      (pageSeo.share_title || inherited.share_title || title) +
      (pageSeo.share_description || inherited.share_description || description
        ? ' · ' + (pageSeo.share_description || inherited.share_description || description) : '');
  };
  if (!global) readPreviewSource('cms/pages').then(pages => {
    if (!notice.isConnected) return;
    inherited = pages['site.identidade']?.seo || {};
    refresh();
  }).catch(() => {
    if (notice.isConnected) notice.textContent = 'Não foi possível consultar os padrões globais publicados.';
  });
  const edit = (key, value) => {
    pageSeo = { ...pageSeo, [key]: value };
    stagePage(true);
    refresh();
  };
  const pathDisplay = make('p', '', seoFields);
  pathDisplay.textContent = global ? 'Padrões do domínio institucional · https://assettotech.com.br'
    : 'Endereço do conteúdo · ' + (editor.elements.slug.value || 'defina o endereço na página');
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
  if (route === 'site.identidade' && location.hash !== '#site.seo/global') {
    mediaButton(seoFields, 'Editar imagem de compartilhamento social', () => {
      document.querySelector('#identity-brand-targets button:last-child')?.click();
    });
  } else renderShareImage(make('div', '', seoFields), route);
  mediaButton(seoFields, 'Salvar rascunho', () => pageSave?.flush());
  const status = make('p', '', seoFields);
  status.setAttribute('role', 'status');
  mediaButton(seoFields, 'Revisar e publicar', async event => {
    const source = document.querySelector('#publish-page');
    await publishEditorPage(source);
    status.textContent = pageStatus.textContent;
  });
  refresh();
  if (seoPanel.open) seoPanel.scrollIntoView({ block: 'start' });
}

function renderShareImage(parent, route) {
  parent.replaceChildren();
  const inherited = route === 'site.identidade' ? pageAppearance.logo?.media?.image_id : null;
  const id = pageSeo?.image_id || inherited;
  const status = make('p', pageSeo?.image_id ? 'Imagem social específica.' :
    inherited ? 'Usando a marca compartilhada.' : 'Imagem de compartilhamento por padrão.', parent);
  status.setAttribute('role', 'status');
  make('small', 'A imagem social é compartilhada na proporção do arquivo original.', parent);
  if (id) {
    const preview = make('img', '', parent);
    preview.className = 'media-editor-sample';
    preview.alt = 'Prévia da imagem de compartilhamento';
    preview.dataset.imageId = id;
    showPrivateMedia(preview, id, 'display');
  }
  const select = id => {
    if (!parent.isConnected || route !== editor.dataset.route) return;
    pageSeo = { ...pageSeo, image_id: id };
    stagePage(true);
    renderShareImage(parent, route);
  };
  mediaButton(parent, 'Selecionar imagem de compartilhamento', () => chooseMedia(item => select(item.id)));
  const upload = make('input', '', make('label', 'Enviar nova imagem social', parent));
  upload.type = 'file';
  upload.accept = mediaAccept;
  upload.onchange = async () => {
    if (!upload.files[0]) return;
    imageUploads++;
    upload.disabled = true;
    try {
      status.textContent = 'Enviando imagem…';
      select((await uploadMedia(upload.files[0])).id);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      upload.disabled = false;
      imageUploads--;
      if (!imageUploads && pendingScreen) showScreen();
    }
  };
  if (pageSeo?.image_id) mediaButton(parent, 'Usar imagem padrão', () => select(null));
}

const originalAdminBrands = new Map([...document.querySelectorAll('[data-admin-brand]')]
  .map(node => [node, [...node.childNodes].map(child => child.cloneNode(true))]));
let adminBrandRevision = 0;

async function refreshAdminBrand() {
  const revision = ++adminBrandRevision;
  try {
    const response = await fetch(apiBase + '/api/cms/pages', { cache: 'no-store' });
    if (!response.ok) return;
    const pages = await response.json();
    if (revision !== adminBrandRevision) return;
    const identity = pages?.['site.identidade']?.appearance || {};
    for (const [node, original] of originalAdminBrands) {
      const media = identity['logo-' + node.dataset.adminBrand]?.media || identity.logo?.media;
      if (!validMediaPlacement(media)) {
        node.replaceChildren(...original.map(child => child.cloneNode(true)));
        continue;
      }
      const logo = new Image();
      logo.className = 'admin-brand-image';
      logo.onload = () => {
        if (revision !== adminBrandRevision) return;
        node.replaceChildren(logo);
        if (node.dataset.adminBrand === 'admin') make('span', 'Administração', node);
      };
      paintMediaImage(logo, { ...media, alt: 'ASSETTO', decorative: false, fit: 'contain' });
      logo.style.maxWidth = media.max_width
        ? 'min(11rem, 55vw, ' + media.max_width + 'px)' : '';
    }
    paintFavicon(identity.favicon?.media || identity.logo?.media);
  } catch { /* Keep the current mark when media is temporarily unavailable. */ }
}

refreshAdminBrand();
