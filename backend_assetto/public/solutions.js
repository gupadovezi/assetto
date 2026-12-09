const solutionsToggle = document.querySelector('#solutions-toggle');
const solutionsMenu = document.querySelector('#solutions-menu');
const catalogPage = document.querySelector('#catalog-page');
const catalogRoute = publicPath.replace(/\/$/, '') === '/solucoes';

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
  homeCard.dataset.structureCard = 'home.card.' + solution.slug;
  homeCard.className = 'solution-card';
  homeCard.dataset.light = '';
  illuminate(homeCard);
  homeCard.dataset.contentId = 'solutions.' + solution.slug;
  solutionIcon(solution, homeCard);
  const homeKey = 'services.cards.' + solution.slug;
  bindVisual('inicio', homeKey + '.title', element('h3', solution.title, homeCard));
  bindVisual('inicio', homeKey + '.description', element('p', solution.home, homeCard));
  const explore = link('Explorar serviço', href, homeCard);
  bindVisual('inicio', homeKey + '.link', explore.firstChild);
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
  const megaKey = 'mega.cards.' + solution.slug;
  bindVisual('cabecalho-site', megaKey + '.href', item);
  bindVisual('cabecalho-site', megaKey + '.title', element('strong', solution.title, copy));
  bindVisual('cabecalho-site', megaKey + '.description', element('small', solution.summary, copy));
  solutionArrow(item);

  if (!catalogRoute) continue;
  const section = element('article', '', catalogCards);
  section.dataset.structureCard = 'catalog.card.' + solution.slug;
  section.id = solution.slug;
  section.tabIndex = -1;
  section.className = 'catalog-card';
  section.dataset.light = '';
  section.dataset.tilt = '';
  illuminate(section);
  section.dataset.contentId = homeCard.dataset.contentId;
  solutionIcon(solution, section);
  const catalogKey = 'cards.' + solution.slug;
  bindVisual('site.catalogo', catalogKey + '.title', element('h2', solution.title, section));
  bindVisual('site.catalogo', catalogKey + '.description', element('p', solution.description, section));
  const needs = element('p', solution.needs, section);
  needs.className = 'catalog-needs';
  bindVisual('site.catalogo', catalogKey + '.needs', needs);
  const details = link('Explorar serviço', href, section);
  bindVisual('site.catalogo', catalogKey + '.link', details.firstChild);
  details.className = 'text-link';
  details.setAttribute('aria-label', 'Explorar serviço: ' + solution.title);
  solutionArrow(details);
  const channels = element('div', '', section);
  channels.className = 'public-actions';
  channels.dataset.contentId = section.dataset.contentId + '.contact';
  commercialLinks(channels, solution);
}

registerStructureGroup('inicio', [...homeCards.children], node => node.dataset.structureCard);
registerStructureGroup('site.catalogo', [...catalogCards.children], node => node.dataset.structureCard);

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

if (catalogRoute || publicPath.startsWith('/solucoes/')) {
  for (const anchor of document.querySelectorAll('header a[href^="#"], footer a[href^="#"]')) {
    anchor.href = '/' + anchor.getAttribute('href');
  }
  for (const anchor of ai.querySelectorAll('a[href^="#"]')) {
    anchor.href = '/' + anchor.getAttribute('href');
  }
}

if (catalogRoute) {
  commercialLinks(document.querySelector('#catalog-contact-actions'));
  home.hidden = true;
  page.hidden = true;
  catalogPage.hidden = false;
  document.title = 'Nossas soluções | ASSETTO';
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
  restoreContactOrigin();
}

window.addEventListener('hashchange', () => setSolutionsOpen(false));
