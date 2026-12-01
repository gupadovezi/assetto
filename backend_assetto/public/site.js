const home = document.querySelector('#home-page');
const ai = document.querySelector('#service-page');
const page = document.querySelector('#content-page');
const menu = document.querySelector('#services-menu');
const menuToggle = document.querySelector('[data-action="toggleMenu"]');
const services = {
  ia: ['Soluções com IA', 'Agentes que atendem, analisam e executam tarefas nos sistemas da sua empresa.'],
  sistemas: ['Desenvolvimento de Sistemas', 'Sistemas web e ERPs sob medida, com painel administrativo e relatórios.'],
  sites: ['Criação de Sites', 'Sites responsivos e páginas para apresentar serviços e receber novos contatos.'],
  automacao: ['Automações de Processos', 'Integração de WhatsApp, e-mail, planilhas e CRM para reduzir trabalho manual.'],
  integracoes: ['Integrações e APIs', 'Integração entre ERP, CRM e sistemas legados para compartilhar dados.'],
  cloud: ['Cloud e Banco de Dados', 'Infraestrutura em nuvem, backups e gestão de desempenho e segurança.'],
  consultoria: ['Consultoria em Tecnologia', 'Diagnóstico técnico e planejamento para priorizar os próximos projetos.'],
};
const titles = { sobre: 'Sobre nós', setores: 'Setores atendidos', cases: 'Cases', blog: 'Blog', contato: 'Contato', agendar: 'Agendar conversa' };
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
      element('p', data.content_markdown, results).className = 'site-copy';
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
  menu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
}

function renderBlocks(managed) {
  for (const block of managed.blocks) {
    const section = element('section', '');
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

function render() {
  const [kind, slug] = (location.hash.slice(1) || 'inicio').split('/');
  const key = kind === 'servicos' ? 'servico-' + slug : kind === 'pagina' ? slug : kind;
  const managed = !slug || kind === 'servicos' || kind === 'pagina'
    ? (Object.hasOwn(publishedPages, key) ? publishedPages[key] : null)
    : null;
  const onHome = kind === 'inicio' && !managed;
  const onAi = kind === 'servicos' && slug === 'ia' && !managed;
  home.hidden = !onHome;
  ai.hidden = !onAi;
  page.hidden = onHome || onAi;
  page.replaceChildren();
  setMenu(false);
  window.scrollTo(0, 0);
  if (onHome || onAi) return;
  const title = Object.hasOwn(titles, kind) ? titles[kind] : undefined;
  element('h1', managed?.title || title || (kind === 'servicos' && Object.hasOwn(services, slug) && services[slug][0]) || 'Página indisponível');
  if (managed) {
    renderBlocks(managed);
    if (kind === 'cases' || kind === 'blog') collection(kind);
    if (kind === 'agendar' || kind === 'contato') inquiry(kind);
    if (kind === 'servicos' || kind === 'inicio') link('Solicitar orçamento', '#contato');
    return;
  }
  if (kind === 'sobre') {
    const about = element('p', defaultAbout);
    about.className = 'site-copy';
    siteContent.then(data => { about.textContent = data.about; });
  } else if (kind === 'setores') {
    element('p', 'Desenvolvemos soluções para equipes de atendimento, operações, comercial e tecnologia. Conte como seu negócio funciona para avaliarmos onde podemos ajudar.');
    link('Falar com a ASSETTO', '#contato');
  } else if (kind === 'contato' || kind === 'agendar') {
    element('p', kind === 'agendar' ? 'Envie sua disponibilidade. Nossa equipe vai retornar para combinar o horário.' : 'Conte o que sua empresa precisa e deixe um e-mail para retorno.');
    if (kind === 'contato') {
      const channels = element('p', '');
      link('contato@assetto.com.br', 'mailto:contato@assetto.com.br', channels).dataset.email = '';
      channels.append(' ');
      const phone = link('', '', channels);
      phone.dataset.phone = '';
      phone.hidden = true;
      siteContent.then(data => contactLinks(channels, data));
    }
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

document.querySelectorAll('[data-action="goService"], [data-action="goHome"]').forEach(control => {
  const anchor = document.createElement('a');
  for (const { name, value } of control.attributes) {
    if (!['data-action', 'role', 'tabindex'].includes(name)) anchor.setAttribute(name, value);
  }
  anchor.href = control.dataset.action === 'goHome' ? '#inicio' : '#servicos/ia';
  anchor.append(...control.childNodes);
  control.replaceWith(anchor);
});
for (const [slug, [title]] of Object.entries(services)) {
  if (slug === 'ia') continue;
  for (const label of document.querySelectorAll('div')) {
    if (label.childElementCount || label.textContent.trim() !== title) continue;
    const card = label.closest('div[style*="cursor:pointer"]');
    if (card && (menu.contains(card) || home.contains(card))) {
      card.style.cursor = '';
      link('Ver serviço →', '#servicos/' + slug, card).className = 'service-link';
    }
  }
}
menuToggle.addEventListener('click', () => setMenu(menu.hidden));
menuToggle.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    setMenu(menu.hidden);
  }
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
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
window.addEventListener('hashchange', render);
siteContent.then(data => contactLinks(document.querySelector('footer'), data));
render();
request('cms/pages').then(data => {
  publishedPages = data;
  const menuLinks = document.querySelector('#managed-page-links');
  for (const [slug, managed] of Object.entries(data)) {
    if (!managed.show_in_menu) continue;
    const target = slug.startsWith('servico-') && Object.hasOwn(services, slug.slice(8))
      ? 'servicos/' + slug.slice(8) : Object.hasOwn(titles, slug) || slug === 'inicio' ? slug : 'pagina/' + slug;
    link(managed.title, '#' + target, menuLinks);
  }
  menuLinks.hidden = !menuLinks.children.length;
  if (!page.querySelector('form')?.matches(':focus-within')) render();
}).catch(() => {});
