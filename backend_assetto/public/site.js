const home = document.querySelector('#home-page');
const publicPath = typeof previewRuntime === 'undefined' ? location.pathname : previewRuntime.path;
const ai = document.querySelector('#service-page');
const page = document.querySelector('#content-page');
const menu = document.querySelector('#services-menu');
const menuToggle = document.querySelector('[data-action="toggleMenu"]');
const homeSections = new Map([...home.querySelectorAll('section[id]')].map(section => [section.id, section]));
const services = Object.fromEntries(Object.entries(pageCatalog)
  .filter(([key]) => key.startsWith('servico-'))
  .map(([key, item]) => [key.slice(8), [item.title, item.text]]));
const titles = Object.fromEntries(Object.entries(pageCatalog).map(([key, item]) => [key, item.title]));
const layouts = Object.fromEntries(Object.entries(pageCatalog).filter(([, item]) => item.layout)
  .map(([key, item]) => {
    const root = document.querySelector(item.layout);
    return [key, { root, bindings: getLayoutBindings(root) }];
  }));
const defaultAbout = 'A ASSETTO desenvolve soluções de tecnologia, automação e inteligência artificial para empresas.';
const siteContent = request('site').catch(() => ({
  about: defaultAbout,
  channels: { whatsapp_enabled: false, email_enabled: false, instagram_enabled: false, form_enabled: false },
  channels_published: true,
}));
let publishedPages = {};
discoverVisualContent(layouts);
discoverAppearance();
const contactTrailKey = 'assetto:contact-destination';

function element(tag, value, parent = page) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}

function link(label, href, parent = page) {
  const node = element('a', label, parent);
  node.href = href;
  return node;
}

function contactKind(url) {
  return url.origin === location.origin && url.pathname === '/' &&
    ['#contato', '#agendar'].includes(url.hash);
}

function rememberContactOrigin(event) {
  const anchor = event.target.closest('a[href]');
  if (!anchor || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
    event.metaKey || event.shiftKey || event.altKey || anchor.target || anchor.hasAttribute('download')) return;
  const destination = new URL(anchor.href);
  if (!contactKind(destination) || contactKind(location)) return;
  try {
    const index = [...document.links].filter(item => item.href === anchor.href).indexOf(anchor);
    history.replaceState({
      ...history.state,
      assettoContactOrigin: { x: scrollX, y: scrollY, link: anchor.href, index },
    }, '');
    sessionStorage.setItem(contactTrailKey, destination.href);
  } catch {
    // The form remains usable if browser storage is unavailable.
  }
}

function restoreContactOrigin() {
  const saved = history.state?.assettoContactOrigin;
  if (!saved) return;
  const { assettoContactOrigin, ...state } = history.state;
  history.replaceState(state, '');
  requestAnimationFrame(() => {
    const match = [...document.links].filter(item => item.href === saved.link)[saved.index];
    if (match?.getClientRects().length) match.focus({ preventScroll: true });
    window.scrollTo(saved.x, saved.y);
  });
}

function contactControls() {
  let fromSite = Boolean(history.state?.assettoContactVisit);
  try {
    if (sessionStorage.getItem(contactTrailKey) === location.href) {
      fromSite = true;
      sessionStorage.removeItem(contactTrailKey);
      history.replaceState({ ...history.state, assettoContactVisit: true }, '');
    }
  } catch {}
  const controls = element('div', '');
  controls.className = 'contact-return';
  function leave() {
    if (typeof previewRuntime !== 'undefined') {
      previewRuntime.returnToHome();
      return;
    }
    if (fromSite) history.back();
    else location.replace('/#vamos-conversar');
  }
  const back = element('button', '← Voltar', controls);
  const close = element('button', '×', controls);
  back.type = close.type = 'button';
  close.setAttribute('aria-label', 'Fechar formulário');
  back.onclick = close.onclick = leave;
  if (fromSite) back.focus({ preventScroll: true });
}

function updateCommercialChannels(parent, data, solution) {
  const destinations = contactDestinations(data, solution);
  const whatsapp = parent.querySelector('[data-whatsapp]');
  const options = parent.querySelector('[data-contact-options]');
  if (whatsapp) whatsapp.hidden = !destinations.whatsapp;
  if (whatsapp && destinations.whatsapp) {
    whatsapp.hidden = false;
    connectContactAction(whatsapp, destinations, 'whatsapp');
  }
  if (options && (destinations.email || destinations.instagram)) {
    options.hidden = false;
    options.classList.toggle('primary', !destinations.whatsapp);
    options.classList.toggle('secondary', Boolean(destinations.whatsapp));
    connectContactAction(options, destinations, 'options');
  }
}

function updateContactFormLinks(root, data) {
  const channels = data.channels;
  if (!channels) return;
  for (const anchor of root.querySelectorAll('a[href="#contato"], a[href="/#contato"], a[data-form-call]')) {
    anchor.hidden = !formDestinationAvailable(channels);
    if (channels.form_destination !== '/#contato' || anchor.hasAttribute('data-form-call')) {
      anchor.href = channels.form_destination;
    }
    if (anchor.hasAttribute('data-form-call')) anchor.textContent = channels.form_label;
  }
  for (const anchor of root.querySelectorAll('a[href="#agendar"], a[href="/#agendar"]')) {
    if (channels.booking_enabled === false) anchor.hidden = true;
  }
}

function formDestinationAvailable(channels) {
  return channels?.form_enabled !== false &&
    (channels?.form_destination !== '/#agendar' || channels?.booking_enabled !== false);
}

function updateManagedCommercialLink(anchor, destinations) {
  const url = URL.parse(anchor?.getAttribute('href') || '', location.href);
  if (!anchor || !url) return;
  if (url.protocol === 'mailto:') {
    anchor.hidden = !destinations.email;
    if (destinations.email) anchor.href = destinations.email;
  } else if (url.protocol === 'https:' && ['wa.me', 'api.whatsapp.com'].includes(url.hostname)) {
    anchor.hidden = !destinations.whatsapp;
    if (destinations.whatsapp) {
      anchor.href = destinations.whatsapp;
      connectContactAction(anchor, destinations, 'whatsapp');
    }
  } else if (url.protocol === 'https:' && ['instagram.com', 'www.instagram.com'].includes(url.hostname)) {
    anchor.hidden = !destinations.instagram;
    if (destinations.instagram) anchor.href = destinations.instagram;
  }
}

function renderContactLinks() {
  const channels = element('div', '');
  channels.className = 'public-actions';
  commercialLinks(channels);
}

function commercialLinks(channels, solution) {
  const whatsapp = element('button', 'Conversar pelo WhatsApp', channels);
  whatsapp.type = 'button';
  whatsapp.className = 'public-button primary whatsapp-action';
  whatsapp.dataset.whatsapp = '';
  whatsapp.hidden = true;
  const options = element('button', 'Outras opções de contato', channels);
  options.type = 'button';
  options.className = 'public-button secondary';
  options.dataset.contactOptions = '';
  options.hidden = true;
  registerCommercialStyle(channels, whatsapp, options);
  if (channels.parentElement === page && publicPath === '/') {
    registerAppearance('contato', 'button', 'contact.whatsapp', whatsapp);
    registerAppearance('contato', 'button', 'contact.options', options);
  }
  siteContent.then(data => updateCommercialChannels(channels, data, solution));
}

function inquiry(kind) {
  const booking = kind === 'agendar';
  const form = element('form', '');
  form.dataset.endpoint = booking ? 'booking' : 'contact';
  form.innerHTML = `
    <label>Nome <input name="name" autocomplete="name" required minlength="2" maxlength="160"></label>
    <label>E-mail <input name="email" type="email" autocomplete="email" required></label>
    <label>Empresa <input name="company" autocomplete="organization" maxlength="160"></label>
    <label>Telefone <input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
    ${booking ? '<label>Dia ou horário de preferência <input name="preferred_datetime_text" maxlength="200"></label><label>Como podemos ajudar? <textarea name="notes" maxlength="2000"></textarea></label>' : '<label>Como podemos ajudar? <textarea name="message" required minlength="5" maxlength="5000"></textarea></label>'}
    <button>Enviar solicitação</button><p role="status"></p>`;
  return form;
}

async function collection(kind, slug) {
  const results = element('section', 'Carregando…');
  registerAppearance(kind, 'section', 'page.content', results);
  try {
    const data = await request(kind + (slug ? '/' + encodeURIComponent(slug) : ''));
    results.textContent = '';
    if (slug) {
      link('Voltar para ' + titles[kind], '#' + kind, results);
      element('h2', data.title, results);
      const details = [data.author_name, data.client_name, data.service_category].filter(Boolean);
      if (details.length) element('p', details.join(' · '), results);
      const privateId = data.cover_image_url?.match(/^\/api\/cms\/images\/([a-f0-9]{32})$/)?.[1];
      const cover = data.cover_image_url && URL.parse(data.cover_image_url, location.href);
      if (cover && ['http:', 'https:'].includes(cover.protocol)) {
        if (typeof previewRuntime === 'undefined' || privateId) {
          const image = element('img', '', results);
          image.alt = '';
          image.src = typeof previewRuntime === 'undefined' ? cover.href : previewRuntime.image(privateId);
        }
      }
      const summary = data.summary || data.excerpt;
      if (summary) element('p', summary, results);
      element('p', data.content_markdown, results).className = 'site-copy';
      const result = [data.result_metric_label, data.result_metric_value].filter(Boolean);
      if (result.length) element('p', result.join(' · '), results);
    } else if (!data.length) {
      results.textContent = kind === 'blog' ? 'Ainda não há artigos publicados.' : 'Ainda não há cases publicados.';
    } else {
      for (const item of data) {
        const card = element('article', '', results);
        const href = typeof previewRuntime === 'undefined' ? '/' + kind + '/' : '#' + kind + '/';
        link(item.title, href + encodeURIComponent(item.slug), element('h2', '', card));
        if (item.summary || item.excerpt) element('p', item.summary || item.excerpt, card);
      }
    }
  } catch (error) {
    results.textContent = error.message;
  }
}

function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
}

function renderBlocks(managed, parent = page, route = '') {
  const structureNodes = [];
  for (const block of managed.blocks) {
    const section = element('section', '', parent);
    const prefix = 'managed.block.' + block.visual_id;
    if (block.heading) {
      const title = element('h2', block.heading, section);
      if (route && block.visual_id) bindVisual(route, prefix + '.heading', title);
    }
    if (block.text) {
      const text = element('p', block.text, section);
      text.className = 'site-copy';
      if (route && block.visual_id) bindVisual(route, prefix + '.text', text);
    }
    if (block.image_id) {
      const image = element('img', '', section);
      image.dataset.mediaOriginal = block.image_id;
      image.src = typeof previewRuntime === 'undefined'
        ? apiBase + '/api/cms/images/' + encodeURIComponent(block.image_id)
        : previewRuntime.image(block.image_id);
      image.alt = block.alt;
      image.loading = 'lazy';
    }
    if (route && block.visual_id) {
      registerAppearance(route, 'image', 'managed.block.' + block.visual_id + '.image', section);
      structureNodes.push([section, 'block.' + block.visual_id]);
    }
  }
  const keys = new Map(structureNodes);
  if (route) registerStructureGroup(route, [...keys.keys()], node => keys.get(node));
}

function render({ navigate = false } = {}) {
  const pathname = publicPath.replace(/\/$/, '');
  if (pathname === '/solucoes') return;
  const directService = /^\/solucoes\/([a-z-]+)$/.exec(pathname)?.[1];
  const fragment = typeof previewRuntime === 'undefined'
    ? location.hash.slice(1) || document.body.dataset.publicRoute || '' : previewRuntime.fragment;
  if (navigate && fragment === 'conteudo') return;
  const section = homeSections.get(fragment);
  const wasHome = !home.hidden;
  const [kind, slug] = directService ? ['servicos', directService]
    : (section || fragment === 'conteudo' ? 'inicio' : fragment || 'inicio').split('/');
  const key = kind === 'servicos' ? 'servico-' + slug : kind === 'pagina' ? slug : kind;
  const record = !slug || kind === 'servicos' || kind === 'pagina'
    ? (Object.hasOwn(publishedPages, key) ? publishedPages[key] : null)
    : null;
  const managed = record?.visual_only ? null : record;
  const onHome = Boolean(section) || (kind === 'inicio' && (!managed || (managed.layout_enabled ?? Boolean(managed.layout_text))));
  const onAi = kind === 'servicos' && slug === 'ia' &&
    Boolean(managed?.layout_enabled ?? Object.keys(managed?.layout_text ?? {}).length);
  for (const [id, { root }] of Object.entries(layouts)) {
    root.querySelector('[data-managed-blocks]')?.remove();
    const content = publishedPages[id];
    if (!(content?.layout_enabled ?? Boolean(content?.layout_text)) || !content.blocks.length) continue;
    if (id !== 'inicio' && id !== 'servico-ia') continue;
    const extra = element('div', '', root);
    extra.dataset.managedBlocks = '';
    extra.className = 'site-page';
    renderBlocks(content, extra, id);
  }
  home.hidden = !onHome;
  ai.hidden = !onAi;
  page.hidden = onHome || onAi;
  page.replaceChildren();
  if (navigate) setMenu(false);
  for (const item of menu.querySelectorAll('a')) {
    if (item.hash === location.hash) item.setAttribute('aria-current', section ? 'location' : 'page');
    else item.removeAttribute('aria-current');
  }
  if (section) {
    if (navigate || !wasHome) section.scrollIntoView();
  } else if (fragment !== 'conteudo' && (navigate || wasHome !== onHome)) {
    window.scrollTo(0, 0);
  }
  if (onHome || onAi) {
    document.body.removeAttribute('data-service-pending');
    if (onAi) registerPageAppearance('servico-ia', ai);
    restoreContactOrigin();
    return;
  }
  const solution = kind === 'servicos' && solutionCatalog.find(item => item.slug === slug);
  if (solution && !managed) {
    document.body.setAttribute('data-service-pending', '');
    const mount = element('div', '', page);
    mount.className = 'service-mount';
    mount.dataset.service = solution.slug;
    page.classList.add('service-page-shell');
    const renderer = typeof previewRuntime === 'undefined'
      ? '/service-pages.js?v=544' : new URL('/preview-modules/service-pages.js?v=544', location.href).href;
    import(renderer).then(({ renderService }) => {
      if (mount.isConnected) {
        renderService(mount, solution);
        document.body.removeAttribute('data-service-pending');
        restoreContactOrigin();
      }
    }).catch(() => {
      if (!mount.isConnected) return;
      element('h1', solution.title, mount);
      element('p', solution.description, mount);
      link('Vamos conversar', '/#vamos-conversar', mount);
      document.body.removeAttribute('data-service-pending');
      restoreContactOrigin();
    });
    return;
  }
  page.classList.remove('service-page-shell');
  document.body.removeAttribute('data-service-pending');
  registerPageAppearance(key, page);
  const title = Object.hasOwn(titles, kind) ? titles[kind] : undefined;
  if (kind === 'contato' || kind === 'agendar') contactControls();
  const heading = element('h1', managed?.title || title || (kind === 'servicos' && Object.hasOwn(services, slug) && services[slug][0]) || 'Página indisponível');
  if (managed || ['sobre', 'setores', 'contato', 'agendar', 'blog', 'cases'].includes(kind)) {
    bindVisual(key, managed ? 'managed.title' : 'page.title', heading);
  }
  if (managed) {
    renderBlocks(managed, page, key);
    if (kind === 'cases' || kind === 'blog') collection(kind);
    if (kind === 'contato') renderContactLinks();
    if (kind === 'agendar' || kind === 'contato') renderInquiry(kind);
    if (kind === 'setores') link('Falar com a ASSETTO', '#contato');
    if (kind === 'servicos' || kind === 'inicio') link('Solicitar orçamento', '/#contato');
    siteContent.then(data => updateContactFormLinks(page, data));
    restoreContactOrigin();
    return;
  }
  if (kind === 'sobre') {
    const about = element('p', defaultAbout);
    about.className = 'site-copy';
    siteContent.then(data => {
      about.textContent = data.about;
      if (about.isConnected) bindVisual('sobre', 'page.intro', about);
    });
  } else if (kind === 'setores') {
    bindVisual('setores', 'page.intro', element('p', pageCatalog.setores.text));
    link('Falar com a ASSETTO', '#contato');
  } else if (kind === 'contato' || kind === 'agendar') {
    bindVisual(kind, 'page.intro', element('p', pageCatalog[kind].text));
    if (kind === 'contato') renderContactLinks();
    renderInquiry(kind);
  } else if (kind === 'cases' || kind === 'blog') {
    collection(kind, slug);
  } else if (kind === 'servicos' && Object.hasOwn(services, slug)) {
    element('p', services[slug][1]);
    link('Solicitar orçamento', '#contato');
  } else {
    link('Voltar ao início', '#inicio');
  }
  siteContent.then(data => updateContactFormLinks(page, data));
  restoreContactOrigin();
}

function renderInquiry(kind) {
  const form = inquiry(kind);
  const trap = element('input', '', form);
  trap.name = 'website';
  trap.tabIndex = -1;
  trap.autocomplete = 'off';
  trap.hidden = true;
  registerAppearance(kind, 'section', 'page.form', form);
  registerAppearance(kind, 'button', 'contact.form', form.querySelector('button'));
  const prefix = kind === 'contato' ? 'form' : 'booking';
  siteContent.then(data => {
    if (!form.isConnected) return;
    if (data.channels?.[prefix + '_enabled'] === false) {
      form.hidden = true;
      element('p', kind === 'contato' ? 'Formulário de contato indisponível.' : 'Agendamento indisponível.', form.parentElement);
      return;
    }
    const instructions = data.channels?.[prefix + '_instructions'];
    if (instructions) form.prepend(element('p', instructions, form));
    form.dataset.success = data.channels?.[prefix + '_success'] || '';
    form.dataset.error = data.channels?.[prefix + '_error'] || '';
    const labels = data.channels?.[prefix + '_field_labels'] || {};
    const required = data.channels?.[prefix + '_required_fields'] || [];
    const hidden = data.channels?.[prefix + '_hidden_fields'] || [];
    for (const input of form.querySelectorAll('label input, label textarea')) {
      if (labels[input.name]) input.parentNode.firstChild.textContent = labels[input.name] + ' ';
      if (required.includes(input.name)) input.required = true;
      if (hidden.includes(input.name) && !input.required) {
        input.disabled = true;
        input.parentElement.hidden = true;
      }
    }
  });
}

const menuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';
const menuHeader = menu.closest('.public-header');
new ResizeObserver(() => {
  menu.style.setProperty('--mobile-menu-offset', menuHeader.clientHeight + 'px');
}).observe(menuHeader);
menuToggle.addEventListener('click', () => setMenu(!menuOpen()));
menu.addEventListener('click', event => {
  if (!menuOpen() || event.defaultPrevented) return;
  const anchor = event.target.closest('a');
  if (!anchor) return;
  setMenu(false);
  // Keep keyboard focus on a visible control when the mobile disclosure closes.
  menuToggle.focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  rememberContactOrigin(event);
  if (event.target.closest('.commercial-dialog')) return;
  if (!menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (document.querySelector('.commercial-dialog[open]')) return;
  if (event.key === 'Escape' && !event.defaultPrevented && menuOpen()) {
    setMenu(false);
    menuToggle.focus();
  } else if (event.key === 'Escape' && !event.defaultPrevented && contactKind(location)) {
    document.querySelector('.contact-return button')?.click();
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  const endpoint = form.dataset.endpoint;
  if (!endpoint) return;
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  const status = form.querySelector('[role="status"]');
  const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
  button.disabled = true;
  status.textContent = 'Enviando…';
  try {
    const result = await send(endpoint, data);
    status.textContent = endpoint.startsWith('newsletter') ? 'Inscrição confirmada.' :
      form.dataset.success || 'Solicitação recebida. Vamos retornar por e-mail.';
    const schedule = typeof result.scheduling_link === 'string' ? URL.parse(result.scheduling_link) : null;
    if (schedule?.protocol === 'https:') {
      status.append(' ');
      link('Abrir agenda', schedule.href, status);
    }
    form.reset();
  } catch (error) {
    status.textContent = form.dataset.error || (error instanceof TypeError ?
      'Não foi possível enviar. Tente novamente.' : error.message);
  } finally {
    button.disabled = false;
  }
});
window.addEventListener('hashchange', () => render({ navigate: true }));
window.addEventListener('pageshow', event => {
  if (event.persisted) restoreContactOrigin();
});
siteContent.then(data => {
  const footer = document.querySelector('footer');
  const destinations = contactDestinations(data);
  const email = footer.querySelector('[data-email]');
  email.closest('li').hidden = !destinations.email;
  if (destinations.email) email.href = destinations.email;
  footer.querySelector('[data-whatsapp]').closest('li').hidden = !destinations.whatsapp;
  const instagram = footer.querySelector('[data-footer-instagram]');
  instagram.closest('li').hidden = !destinations.instagramEnabled;
  if (destinations.instagram) {
    instagram.href = destinations.instagram;
    instagram.target = '_blank';
    instagram.rel = 'noopener';
    instagram.removeAttribute('aria-disabled');
    instagram.querySelector('small').hidden = true;
  }
  updateCommercialChannels(footer, data);
  updateCommercialChannels(home.querySelector('#vamos-conversar'), data);
  updateContactFormLinks(document, data);
  const header = menu.querySelector('.nav-cta');
  header?.setAttribute('aria-haspopup', 'dialog');
  header?.addEventListener('click', event => {
    const slug = publicPath.match(/^\/solucoes\/([a-z-]+)\/?$/)?.[1] ||
      location.hash.match(/^#servicos\/([a-z-]+)$/)?.[1];
    const destinations = contactDestinations(data, solutionCatalog.find(item => item.slug === slug));
    if (!destinations.whatsapp && !destinations.email && !destinations.instagram) {
      if (!formDestinationAvailable(data.channels)) event.preventDefault();
      return;
    }
    event.preventDefault();
    showCommercialDialog(destinations.whatsapp ? 'whatsapp' : 'options', destinations, header);
  });
  if (header && !destinations.whatsapp && !destinations.email && !destinations.instagram) {
    header.removeAttribute('aria-haspopup');
    header.hidden = !formDestinationAvailable(data.channels);
  }
});
registerStructureGroup('inicio', [...home.querySelectorAll('[data-cms-section]')], node => node.dataset.cmsSection);
registerStructureGroup('site.catalogo', [...document.querySelectorAll('[data-preview-section^="catalog."]')],
  node => node.dataset.previewSection);
registerStructureGroup('servico-ia', [...ai.querySelectorAll('[data-preview-section^="service."]')],
  node => node.dataset.previewSection);
render();
request('cms/pages', { cache: 'no-cache' }).then(data => {
  publishedPages = data;
  for (const [slug, { bindings }] of Object.entries(layouts)) {
    applyLayoutContent(bindings, data[slug]);
  }
  applyVisualContent(data);
  applyAppearance(data);
  for (const [route, content] of Object.entries(data)) {
    if (content.structure) applyPageStructure(route, content.structure);
  }
  siteContent.then(channels => {
    const destinations = contactDestinations(channels);
    const key = 'home.hero.cta_primary';
    const cta = layouts.inicio.bindings.links.find(link => link.key === key + '.href')?.anchor;
    const text = layouts.inicio.bindings.fields.find(field => field.semantic === key + '.label');
    const semantic = data.inicio?.semantic_content ?? {};
    const options = document.querySelector('#hero-contact-options');
    if (options && (destinations.email || destinations.instagram)) {
      options.hidden = false;
      connectContactAction(options, destinations, 'options');
    }
    updateContactFormLinks(home, channels);
    if (channels.channels_published && data.inicio?.layout_enabled !== false) {
      for (const entry of layouts.inicio.bindings.links) {
        if (Object.hasOwn(semantic, entry.key)) updateManagedCommercialLink(entry.anchor, destinations);
      }
    }
    if (cta?.getAttribute('href') === '#vamos-conversar' && text &&
      (text.node.textContent === text.source || Object.hasOwn(semantic, key + '.label')) &&
      !Object.hasOwn(semantic, key + '.href')) {
      if (destinations.whatsapp && !Object.hasOwn(semantic, key + '.label')) {
        text.node.textContent = 'Conversar pelo WhatsApp';
        cta.classList.add('whatsapp-action');
      }
      if (destinations.whatsapp || destinations.email || destinations.instagram) {
        connectContactAction(cta, destinations, destinations.whatsapp ? 'whatsapp' : 'options');
      } else if (!formDestinationAvailable(channels.channels)) {
        cta.hidden = true;
      }
    }
  });
  const menuLinks = document.querySelector('#managed-page-links');
  for (const [slug, managed] of Object.entries(data)) {
    if (!managed.show_in_menu || managed.visual_only ||
        ['cabecalho-site', 'rodape-site', 'site.catalogo', 'site.identidade', 'blog'].includes(slug)) continue;
    const target = slug.startsWith('servico-') && Object.hasOwn(services, slug.slice(8))
      ? 'servicos/' + slug.slice(8) : Object.hasOwn(titles, slug) || slug === 'inicio' ? slug : 'pagina/' + slug;
    link(managed.title, '/#' + target, menuLinks);
  }
  menuLinks.hidden = !menuLinks.children.length;
  const activeService = page.querySelector('.service-mount')?.dataset.service;
  if (activeService && (!publishedPages['servico-' + activeService] ||
      publishedPages['servico-' + activeService].visual_only)) return;
  if (!page.querySelector('form')?.matches(':focus-within')) render();
}).catch(() => {});
