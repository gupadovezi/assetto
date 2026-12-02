const solutionsToggle = document.querySelector('#solutions-toggle');
const solutionsMenu = document.querySelector('#solutions-menu');
const catalogPage = document.querySelector('#catalog-page');
const catalogRoute = location.pathname.replace(/\/$/, '') === '/solucoes';

function setSolutionsOpen(open) {
  solutionsToggle.setAttribute('aria-expanded', String(open));
  solutionsMenu.inert = !open;
}

function solutionIcon(solution, parent) {
  const badge = element('span', '', parent);
  badge.className = 'solution-icon';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', solution.icon);
  svg.append(path);
  badge.append(svg);
}

function solutionArrow(parent) {
  element('span', '↗', parent).setAttribute('aria-hidden', 'true');
}

const homeCards = document.querySelector('#home-solutions');
const megaCards = document.querySelector('#mega-cards');
const catalogCards = document.querySelector('#catalog-cards');

for (const solution of solutionCatalog) {
  const href = '/solucoes/' + solution.slug;
  const homeCard = element('article', '', homeCards);
  homeCard.className = 'solution-card';
  homeCard.dataset.light = '';
  illuminate(homeCard);
  homeCard.dataset.contentId = 'solutions.' + solution.slug;
  solutionIcon(solution, homeCard);
  element('h3', solution.title, homeCard);
  element('p', solution.home, homeCard);
  const explore = link('Explorar serviço', href, homeCard);
  explore.className = 'text-link';
  explore.setAttribute('aria-label', 'Explorar serviço: ' + solution.title);
  solutionArrow(explore);

  const item = link('', href, megaCards);
  item.className = 'mega-card';
  item.dataset.light = '';
  illuminate(item);
  item.dataset.contentId = homeCard.dataset.contentId;
  solutionIcon(solution, item);
  const copy = element('span', '', item);
  element('strong', solution.title, copy);
  element('small', solution.summary, copy);
  solutionArrow(item);

  if (!catalogRoute) continue;
  const section = element('article', '', catalogCards);
  section.id = solution.slug;
  section.tabIndex = -1;
  section.className = 'catalog-card';
  section.dataset.light = '';
  section.dataset.tilt = '';
  illuminate(section);
  section.dataset.contentId = homeCard.dataset.contentId;
  solutionIcon(solution, section);
  element('h2', solution.title, section);
  element('p', solution.description, section);
  element('p', solution.needs, section).className = 'catalog-needs';
  const details = link('Explorar serviço', href, section);
  details.className = 'text-link';
  details.setAttribute('aria-label', 'Explorar serviço: ' + solution.title);
  solutionArrow(details);
  const channels = element('div', '', section);
  channels.className = 'public-actions';
  channels.dataset.contentId = section.dataset.contentId + '.contact';
  const message = 'Olá! Conheci a ASSETTO pelo site e gostaria de conversar sobre ' + solution.title.toLowerCase() + '.';
  const email = link('Conversar por e-mail', '#vamos-conversar', channels);
  email.href = '/#vamos-conversar';
  email.className = 'text-link';
  siteContent.then(data => {
    email.href = 'mailto:' + data.email + '?subject=' + encodeURIComponent(solution.title) + '&body=' + encodeURIComponent(message);
    const destination = whatsappDestination(data.phone);
    if (destination) {
      const whatsapp = link('Conversar pelo WhatsApp', destination + '?text=' + encodeURIComponent(message), channels);
      whatsapp.className = 'text-link';
      channels.prepend(whatsapp);
    }
  });
}

solutionsToggle.addEventListener('click', () => setSolutionsOpen(solutionsMenu.inert));
solutionsMenu.addEventListener('click', event => {
  if (!event.target.closest('a')) return;
  if (menuToggle.getAttribute('aria-expanded') !== 'true') solutionsToggle.focus({ preventScroll: true });
  setSolutionsOpen(false);
});
menuToggle.addEventListener('click', () => {
  if (menuToggle.getAttribute('aria-expanded') === 'false') setSolutionsOpen(false);
});
document.addEventListener('click', event => {
  if (!event.target.closest('.solution-disclosure')) {
    if (!solutionsMenu.inert && solutionsMenu.contains(document.activeElement)) {
      solutionsToggle.focus({ preventScroll: true });
    }
    setSolutionsOpen(false);
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || solutionsMenu.inert) return;
  event.preventDefault();
  setSolutionsOpen(false);
  solutionsToggle.focus();
}, true);

if (catalogRoute || location.pathname.startsWith('/solucoes/')) {
  for (const anchor of document.querySelectorAll('header a[href^="#"], footer a[href^="#"]')) {
    anchor.href = '/' + anchor.getAttribute('href');
  }
  for (const anchor of ai.querySelectorAll('a[href^="#"]')) {
    anchor.href = '/' + anchor.getAttribute('href');
  }
}

if (catalogRoute) {
  home.hidden = true;
  page.hidden = true;
  catalogPage.hidden = false;
  document.title = 'Nossas soluções | ASSETTO';
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

window.addEventListener('hashchange', () => setSolutionsOpen(false));
