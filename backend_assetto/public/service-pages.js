import { serviceCopy } from './service-copy.js?v=531';
import { demonstration } from './service-demos.js?v=544';
import { serviceIllustration } from './service-illustrations.js?v=543';

function add(parent, tag, value, name, field) {
  const node = element(tag, value, parent);
  if (name) node.className = name;
  if (field) node.dataset.contentField = field;
  return node;
}

function contact(parent, solution) {
  const channels = add(parent, 'div', '', 'public-actions service-channels', 'contact');
  commercialLinks(channels, solution);
}

export function renderService(mount, solution) {
  const data = serviceCopy[solution.slug];
  const route = 'servico-' + solution.slug;
  const property = (key, node) => bindVisual(route, key, node);
  if (!document.querySelector('meta[name="assetto-custom-title"]')) {
    document.title = solution.title + ' | ASSETTO';
  }
  const root = add(mount, 'article', '', 'service-detail service-' + data.layout);
  registerPageAppearance(route, root);
  root.dataset.contentId = 'solutions.' + solution.slug;
  const hero = add(root, 'header', '', 'service-hero', 'hero');
  const back = link('← Todas as soluções', '/solucoes', hero);
  back.className = 'text-link';
  property('hero.label', add(hero, 'p', data.label, 'eyebrow', 'label'));
  property('hero.title', add(hero, 'h1', data.title, '', 'title'));
  property('hero.intro', add(hero, 'p', data.intro, 'service-lead', 'intro'));
  contact(hero, solution);

  const story = add(root, 'section', '', 'service-story', 'argument');
  const storyText = add(story, 'div', '');
  property('argument.headline', add(storyText, 'h2', data.phrases[0], 'gradient-text', 'headline'));
  property('argument.description', add(storyText, 'p', data.argument, '', 'description'));
  const examples = add(root, 'section', '', 'service-examples', 'possibilities');
  property('possibilities.headline', add(examples, 'h2', data.phrases[1] || 'Possibilidades', '', 'headline'));
  const cards = add(examples, 'div', '', 'service-cards');
  for (const item of data.cards) {
    const card = add(cards, 'article', '', 'service-card', 'option-' + item.id);
    card.dataset.structureCard = 'service.card.' + item.id;
    illuminate(card);
    property('possibilities.cards.' + item.id + '.title', add(card, 'h3', item.title));
    property('possibilities.cards.' + item.id + '.description', add(card, 'p', item.detail));
  }
  registerStructureGroup(route, [...cards.children], node => node.dataset.structureCard);

  const approach = add(root, 'section', '', 'service-approach', 'approach');
  const approachText = add(approach, 'div', '');
  property('approach.headline', add(approachText, 'h2', data.phrases[2] || data.phrases[1], 'gradient-text', 'headline'));
  property('approach.description', add(approachText, 'p', data.approach, '', 'description'));
  property('approach.principle', add(approach, 'p', data.caption, 'service-note', 'principle'));

  const earlyDemo = ['studio', 'mobile', 'network', 'exchange', 'stack'].includes(data.layout);
  demonstration(earlyDemo ? story : approach, data, route);
  const illustrationParent = earlyDemo ? approach : story;
  serviceIllustration(illustrationParent, solution.slug);
  registerAppearance(route, 'effect', 'service.illustration', illustrationParent.querySelector('.service-illustration'));
  if (!earlyDemo) {
    root.insertBefore(approach, story);
    root.insertBefore(examples, story);
  }

  const footer = add(root, 'section', '', 'service-cta', 'closing');
  property('closing.kicker', add(footer, 'p', data.phrases.at(-1), 'eyebrow', 'kicker'));
  property('closing.headline', add(footer, 'h2', data.closing, '', 'headline'));
  contact(footer, solution);
  for (const region of [hero, story, examples, approach, footer]) {
    registerAppearance(route, 'section', 'service.' + region.dataset.contentField, region);
  }
  registerStructureGroup(route, [...root.children].filter(node => node.tagName === 'SECTION' ||
    node.dataset.contentField === 'hero'), node => node.dataset.contentField && 'service.' + node.dataset.contentField);
}
