const home = document.querySelector('#home-page');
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
const siteContent = request('site').catch(() => ({ email: 'contato@assetto.com.br', phone: '', about: defaultAbout }));
let publishedPages = {};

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

function contactLinks(parent, data) {
  for (const email of parent.querySelectorAll('[data-email]')) {
    email.textContent = data.email;
    email.href = 'mailto:' + data.email;
  }
  for (const phone of parent.querySelectorAll('[data-phone]')) {
    phone.textContent = data.phone;
    phone.href = 'tel:' + data.phone.replace(/[^0-9+]/g, '');
    phone.hidden = !data.phone;
  }
}

function renderContactLinks() {
  const channels = element('p', '');
  link('contato@assetto.com.br', 'mailto:contato@assetto.com.br', channels).dataset.email = '';
  channels.append(' ');
  const phone = link('', '', channels);
  phone.dataset.phone = '';
  phone.hidden = true;
  siteContent.then(data => contactLinks(channels, data));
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
}

async function collection(kind, slug) {
  const results = element('section', 'Carregando…');
  try {
    const data = await request(kind + (slug ? '/' + encodeURIComponent(slug) : ''));
    results.textContent = '';
    if (slug) {
      link('Voltar para ' + titles[kind], '#' + kind, results);
      element('h2', data.title, results);
      const details = [data.author_name, data.client_name, data.service_category].filter(Boolean);
      if (details.length) element('p', details.join(' · '), results);
      const cover = data.cover_image_url && URL.parse(data.cover_image_url, location.href);
      if (cover && ['http:', 'https:'].includes(cover.protocol)) {
        const image = element('img', '', results);
        image.alt = '';
        image.src = cover.href;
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
        link(item.title, '#' + kind + '/' + encodeURIComponent(item.slug), element('h2', '', card));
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

function renderBlocks(managed, parent = page) {
  for (const block of managed.blocks) {
    const section = element('section', '', parent);
    if (block.heading) element('h2', block.heading, section);
    if (block.text) element('p', block.text, section).className = 'site-copy';
    if (block.image_id) {
      const image = element('img', '', section);
      image.src = apiBase + '/api/cms/images/' + encodeURIComponent(block.image_id);
      image.alt = block.alt;
      image.loading = 'lazy';
    }
  }
}

function render({ navigate = false } = {}) {
  const pathname = location.pathname.replace(/\/$/, '');
  if (pathname === '/solucoes') return;
  const directService = /^\/solucoes\/([a-z-]+)$/.exec(pathname)?.[1];
  const fragment = location.hash.slice(1);
  if (navigate && fragment === 'conteudo') return;
  const section = homeSections.get(fragment);
  const wasHome = !home.hidden;
  const [kind, slug] = directService ? ['servicos', directService]
    : (section || fragment === 'conteudo' ? 'inicio' : fragment || 'inicio').split('/');
  const key = kind === 'servicos' ? 'servico-' + slug : kind === 'pagina' ? slug : kind;
  const managed = !slug || kind === 'servicos' || kind === 'pagina'
    ? (Object.hasOwn(publishedPages, key) ? publishedPages[key] : null)
    : null;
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
    renderBlocks(content, extra);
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
  if (onHome || onAi) return;
  const solution = kind === 'servicos' && solutionCatalog.find(item => item.slug === slug);
  if (solution && !managed) {
    const mount = element('div', '', page);
    mount.className = 'service-mount';
    mount.dataset.service = solution.slug;
    page.classList.add('service-page-shell');
    import('/service-pages.js?v=43').then(({ renderService }) => {
      if (mount.isConnected) renderService(mount, solution);
    }).catch(() => {
      if (!mount.isConnected) return;
      element('h1', solution.title, mount);
      element('p', solution.description, mount);
      link('Vamos conversar', '/#vamos-conversar', mount);
    });
    return;
  }
  page.classList.remove('service-page-shell');
  const title = Object.hasOwn(titles, kind) ? titles[kind] : undefined;
  element('h1', managed?.title || title || (kind === 'servicos' && Object.hasOwn(services, slug) && services[slug][0]) || 'Página indisponível');
  if (managed) {
    renderBlocks(managed);
    if (kind === 'cases' || kind === 'blog') collection(kind);
    if (kind === 'contato') renderContactLinks();
    if (kind === 'agendar' || kind === 'contato') inquiry(kind);
    if (kind === 'setores') link('Falar com a ASSETTO', '#contato');
    if (kind === 'servicos' || kind === 'inicio') link('Solicitar orçamento', '/#contato');
    return;
  }
  if (kind === 'sobre') {
    const about = element('p', defaultAbout);
    about.className = 'site-copy';
    siteContent.then(data => { about.textContent = data.about; });
  } else if (kind === 'setores') {
    element('p', pageCatalog.setores.text);
    link('Falar com a ASSETTO', '#contato');
  } else if (kind === 'contato' || kind === 'agendar') {
    element('p', pageCatalog[kind].text);
    if (kind === 'contato') renderContactLinks();
    inquiry(kind);
  } else if (kind === 'cases' || kind === 'blog') {
    collection(kind, slug);
  } else if (kind === 'servicos' && Object.hasOwn(services, slug)) {
    element('p', services[slug][1]);
    link('Solicitar orçamento', '#contato');
  } else {
    link('Voltar ao início', '#inicio');
  }
}

const menuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';
menuToggle.addEventListener('click', () => setMenu(!menuOpen()));
menu.addEventListener('click', event => {
  if (!menuOpen()) return;
  const anchor = event.target.closest('a');
  if (!anchor) return;
  setMenu(false);
  // Keep keyboard focus on a visible control when the mobile disclosure closes.
  menuToggle.focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && menuOpen()) {
    setMenu(false);
    menuToggle.focus();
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
    status.textContent = endpoint.startsWith('newsletter') ? 'Inscrição confirmada.' : 'Solicitação recebida. Vamos retornar por e-mail.';
    const schedule = typeof result.scheduling_link === 'string' ? URL.parse(result.scheduling_link) : null;
    if (schedule?.protocol === 'https:') {
      status.append(' ');
      link('Abrir agenda', schedule.href, status);
    }
    form.reset();
  } catch (error) {
    status.textContent = error instanceof TypeError ? 'Não foi possível enviar. Tente novamente.' : error.message;
  } finally {
    button.disabled = false;
  }
});
window.addEventListener('hashchange', () => render({ navigate: true }));
siteContent.then(data => {
  contactLinks(document.querySelector('footer'), data);
  const email = document.querySelector('[data-mail-action]');
  const whatsapp = document.querySelector('[data-whatsapp]');
  email.href = 'mailto:' + data.email;
  const destination = whatsappDestination(data.phone);
  if (destination) {
    whatsapp.href = destination;
    whatsapp.hidden = false;
    email.classList.replace('primary', 'secondary');
  }
});
render();
request('cms/pages').then(data => {
  publishedPages = data;
  for (const [slug, { bindings }] of Object.entries(layouts)) {
    applyLayoutContent(bindings, data[slug]);
  }
  const menuLinks = document.querySelector('#managed-page-links');
  for (const [slug, managed] of Object.entries(data)) {
    if (!managed.show_in_menu || ['cabecalho-site', 'rodape-site', 'blog'].includes(slug)) continue;
    const target = slug.startsWith('servico-') && Object.hasOwn(services, slug.slice(8))
      ? 'servicos/' + slug.slice(8) : Object.hasOwn(titles, slug) || slug === 'inicio' ? slug : 'pagina/' + slug;
    link(managed.title, '/#' + target, menuLinks);
  }
  menuLinks.hidden = !menuLinks.children.length;
  const activeService = page.querySelector('.service-mount')?.dataset.service;
  if (activeService && !Object.hasOwn(publishedPages, 'servico-' + activeService)) return;
  if (!page.querySelector('form')?.matches(':focus-within')) render();
}).catch(() => {});
