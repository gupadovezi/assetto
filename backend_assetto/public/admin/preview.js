const previewPanel = document.querySelector('#preview-panel');
const previewViewport = document.querySelector('#preview-viewport');
const previewStage = document.querySelector('#preview-stage');
const previewVersion = document.querySelector('#preview-version');
const previewScale = document.querySelector('#preview-scale');
const previewStatus = document.querySelector('#preview-status');
const previewExpand = document.querySelector('#preview-expand');
const previewDevices = document.querySelector('#preview-devices');
const previewSelections = new Map();
let previewRoute;
let previewPath;
let previewFrame;
let previewPort;
let previewRevision = 0;
let previewTimeout;
let previewHandshake;
let previewWidth = 1440;
let previewInert = [];
let articlePreview = null;

function previewArticle(kind, fields, historical = false) {
  if (!historical && !fields.title?.trim() && !fields.content_markdown?.trim()) {
    articlePreview = null;
    resetPreviewFrame();
    previewRevision++;
    previewStatus.textContent = 'Preencha o título ou o conteúdo para visualizar o rascunho.';
    previewPanel.scrollIntoView({ block: 'start' });
    return;
  }
  const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(fields.slug || '') ? fields.slug : 'rascunho';
  articlePreview = { kind, fields: { ...fields, slug, title: fields.title || 'Rascunho' }, historical };
  setVisualInteraction(false);
  previewVersion.value = 'draft';
  refreshPreview();
  previewPanel.scrollIntoView({ block: 'start' });
}

function pathForPreview(route) {
  if (route === 'nova-pagina') return '/#pagina/rascunho';
  if (['inicio', 'cabecalho-site', 'rodape-site', 'site.canais', 'site.identidade'].includes(route)) return '/';
  if (route === 'site.catalogo') return '/solucoes';
  if (['sobre', 'setores', 'contato', 'agendar', 'blog', 'cases'].includes(route)) return '/#' + route;
  const service = solutionCatalog.find(item => route === 'servico-' + item.slug);
  if (service) return '/solucoes/' + service.slug;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(route) && Object.hasOwn(entries, route)
    ? '/#pagina/' + route : null;
}

function scalePreview() {
  if (!previewFrame || previewPanel.hidden) return;
  const width = Math.max(1, previewViewport.clientWidth);
  const scale = previewScale.value === 'fit' ? Math.min(width / previewWidth, 1) : Number(previewScale.value);
  const height = previewViewport.clientHeight;
  previewFrame.style.width = previewWidth + 'px';
  previewFrame.style.height = Math.ceil(height / scale) + 'px';
  previewFrame.style.transform = 'scale(' + scale + ')';
  previewStage.style.width = Math.floor(previewWidth * scale) + 'px';
  previewStage.style.height = height + 'px';
  document.querySelector('#preview-dimensions').textContent = previewWidth + ' px · ' +
    Math.round(scale * 100) + '% de escala';
}

function expandPreview(expanded) {
  previewPanel.classList.toggle('preview-expanded', expanded);
  previewExpand.setAttribute('aria-pressed', String(expanded));
  previewExpand.textContent = expanded ? 'Sair do modo expandido' : 'Expandir prévia';
  document.body.classList.toggle('preview-open', expanded);
  if (expanded) {
    previewInert = [...document.querySelectorAll(
      '#admin-workspace > header, .sidebar, .admin-content > :not(#page-tools), #page-tools > :not(#preview-panel)'
    )].filter(node => !node.inert);
    for (const node of previewInert) node.inert = true;
    previewPanel.setAttribute('role', 'dialog');
    previewPanel.setAttribute('aria-modal', 'true');
  } else {
    for (const node of previewInert) node.inert = false;
    previewInert = [];
    previewPanel.removeAttribute('role');
    previewPanel.removeAttribute('aria-modal');
  }
  previewExpand.focus({ preventScroll: true });
  scalePreview();
}

function selectPreviewSection(key) {
  previewSelections.set(previewRoute, key);
  for (const button of document.querySelectorAll('[data-preview-key]')) {
    button.setAttribute('aria-pressed', String(button.dataset.previewKey === key));
  }
  previewPort?.postMessage({ type: 'section', key });
}

function resetPreviewFrame() {
  clearTimeout(previewTimeout);
  if (previewHandshake) window.removeEventListener('message', previewHandshake);
  previewHandshake = null;
  previewPort?.close();
  previewPort = null;
  previewFrame = null;
  previewStage.replaceChildren();
}

async function readPreviewSource(endpoint) {
  const response = await fetch(apiBase + '/api/' + endpoint, { cache: 'no-store' });
  if (!response.ok) throw new Error('Não foi possível carregar a versão publicada.');
  return response.json();
}

function applyPreviewDraft(published, draft) {
  if (!draft) return published;
  return {
    ...published, ...draft,
    blocks: (draft.blocks ?? published?.blocks ?? []).map(block => ({ heading: '', text: '', alt: '', ...block })),
    layout_text: draft.layout_text === null ? null : { ...published?.layout_text, ...draft.layout_text },
    semantic_content: { ...published?.semantic_content, ...draft.semantic_content },
  };
}

async function refreshPreview() {
  const revision = ++previewRevision;
  resetPreviewFrame();
  if (!previewPath) return;
  const route = previewRoute;
  const article = previewVersion.value === 'draft' && articlePreview?.kind === route ? articlePreview : null;
  const path = article ? '/#' + route + '/' + article.fields.slug : previewPath;
  const usingDraft = previewVersion.value === 'draft';
  const versionName = usingDraft ? 'Rascunho' : 'Publicado';
  previewStatus.textContent = 'Carregando ' + versionName.toLowerCase() + '…';
  try {
    if (usingDraft) {
      const user = await auth('me');
      if (!['owner', 'admin'].includes(user.role)) throw new Error('A prévia de rascunho exige acesso administrativo.');
    }
    if (revision !== previewRevision) return;
    const historical = usingDraft && historicalPage?.route === route;
    const draft = usingDraft && (historical ? (route === 'site.canais' ? null : historicalPage.snapshot) : previewDraftFor(route));
    const collectionKey = !article && ['blog', 'cases'].includes(route) ? route : null;
    const channels = usingDraft && channelDraftForPreview(
      historical && route === 'site.canais' ? historicalPage.snapshot : undefined);
    const theme = usingDraft && route !== 'site.identidade'
      ? readLocal('page:site.identidade') || entries['site.identidade']?.draft : null;
    const coverId = article?.fields.cover_image_url?.match(/^\/api\/cms\/images\/([a-f0-9]{32})$/)?.[1];
    const privateIds = [...new Set([...referencedMedia(draft), ...referencedMedia(theme), ...coverId ? [coverId] : []])];
    const [pages, site, images, collection] = await Promise.all([
      readPreviewSource('cms/pages'),
      readPreviewSource('site'),
      Promise.all(privateIds.map(async id => {
        try { return [id, await privateImage(id, 'display')]; }
        catch { return null; }
      })),
      collectionKey ? readPreviewSource(collectionKey) : null,
    ]);
    if (revision !== previewRevision) return;
    if (draft && route === 'nova-pagina') pages.rascunho = applyPreviewDraft(null, draft);
    else if (draft) pages[route] = applyPreviewDraft(pages[route], draft);
    if (usingDraft && route !== 'site.identidade') {
      if (theme) pages['site.identidade'] = applyPreviewDraft(pages['site.identidade'], theme);
    }
    if (channels) {
      site.channels = channels;
      site.channels_published = true;
    }
    const frame = document.createElement('iframe');
    frame.title = 'Pré-visualização do site · ' + versionName;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    const data = { type: 'content', path, scope: route,
      allowEdit: usingDraft && !historical && !article && route !== 'nova-pagina',
      pages, site, images: images.filter(Boolean), collection, article: article?.fields || null };
    const message = historical || article?.historical ? 'Versão histórica · somente visualização' :
      article ? 'Prévia individual · rascunho' : usingDraft && !draft && !channels
      ? 'Sem rascunho nesta página. Exibindo a versão publicada.' : versionName;
    previewFrame = frame;
    function teardown() {
      window.removeEventListener('message', connect);
      previewHandshake = null;
    }
    function connect(event) {
      if (event.source !== frame.contentWindow || revision !== previewRevision ||
          event.origin !== 'null' || event.data?.type !== 'assetto-preview-ready' ||
          event.data.path !== path || event.ports.length !== 1) return;
      teardown();
      clearTimeout(previewTimeout);
      previewPort = event.ports[0];
      previewPort.onmessage = ({ data: result }) => {
        if (!result || typeof result !== 'object') return;
        if (result.type === 'visual-selection') acceptVisualSelection(result);
        if (result.type === 'invalid') previewStatus.textContent = 'A prévia não reconheceu o conteúdo recebido.';
        if (result.type === 'blocked') previewStatus.textContent = message + ' · Ação externa ou envio bloqueado na prévia.';
        if (result.type === 'navigate') {
          const service = solutionCatalog.find(item => result.path === '/solucoes/' + item.slug);
          const hashRoute = typeof result.path === 'string'
            ? result.path.match(/^\/#(?:pagina\/)?([a-z0-9-]+)$/)?.[1] : null;
          const destination = result.path === '/' ? 'inicio' : result.path === '/solucoes' ? 'site.catalogo'
            : service ? 'servico-' + service.slug : hashRoute && pathForPreview(hashRoute) ? hashRoute : null;
          if (destination && !previewPanel.classList.contains('preview-expanded')) location.hash = destination;
          else if (destination) previewStatus.textContent = message + ' · Saia do modo expandido para trocar de página.';
          else previewStatus.textContent = message + ' · Destino fora das páginas disponíveis na prévia.';
        }
        if (result.type === 'escape' && previewPanel.classList.contains('preview-expanded')) expandPreview(false);
        const selected = previewSelections.get(route);
        if (result.type === 'section' && result.key === selected && typeof result.found === 'boolean') {
          previewStatus.textContent = result.found ? message : message + ' · Seção indisponível nesta versão.';
        }
      };
      previewPort.postMessage(data);
      previewPort.postMessage({ type: 'visual-mode', enabled: inVisualEdit && usingDraft });
      if (inVisualEdit && usingDraft) {
        for (const [key, style] of Object.entries(pageAppearance)) {
          sendMediaAppearance(key, style, previewPort);
        }
      }
      previewStatus.textContent = message;
      selectPreviewSection(previewSelections.get(route) ?? null);
    }
    window.addEventListener('message', connect);
    previewHandshake = connect;
    previewTimeout = setTimeout(() => {
      teardown();
      if (previewFrame === frame) previewStatus.textContent = 'A prévia não carregou. Use Atualizar prévia para tentar novamente.';
    }, 12000);
    previewStage.append(frame);
    frame.src = '/admin-preview?' + new URLSearchParams({ page: path });
    scalePreview();
  } catch (error) {
    if (revision === previewRevision) previewStatus.textContent = error.message;
  }
}

function openPagePreview(route) {
  articlePreview = null;
  historicalPage = null;
  if (previewRoute === 'site.identidade' && route !== previewRoute) setVisualInteraction(false);
  previewRoute = route;
  previewPath = pathForPreview(route);
  if (!previewPath && previewPanel.classList.contains('preview-expanded')) expandPreview(false);
  previewPanel.hidden = !previewPath;
  if (['site.identidade', 'nova-pagina'].includes(route)) previewVersion.value = 'draft';
  enterPreviewPage(route);
  if (route === 'site.identidade') setVisualInteraction(true);
  if (!previewSelections.has(route)) {
    if (route === 'cabecalho-site') previewSelections.set(route, 'shared.header');
    if (route === 'rodape-site' || route === 'site.canais') previewSelections.set(route, 'shared.footer');
  }
  refreshPreview();
}

previewDevices.addEventListener('click', event => {
  const button = event.target.closest('button[data-width]');
  if (!button || !previewDevices.contains(button)) return;
  previewWidth = Number(button.dataset.width);
  for (const option of previewDevices.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  scalePreview();
  const selected = previewSelections.get(previewRoute);
  if (selected) requestAnimationFrame(() => selectPreviewSection(selected));
});
previewScale.onchange = scalePreview;
previewVersion.onchange = () => {
  if (previewVersion.value === 'published') setVisualInteraction(false);
  refreshPreview();
};
document.querySelector('#preview-refresh').onclick = refreshPreview;
previewExpand.onclick = () => expandPreview(!previewPanel.classList.contains('preview-expanded'));
new ResizeObserver(scalePreview).observe(previewViewport);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && previewPanel.classList.contains('preview-expanded')) {
    event.preventDefault();
    expandPreview(false);
  }
});
