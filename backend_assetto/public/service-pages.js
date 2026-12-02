import { serviceCopy } from './service-copy.js?v=43';
import { demonstration } from './service-demos.js?v=46';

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
  document.title = solution.title + ' | ASSETTO';
  const root = add(mount, 'article', '', 'service-detail service-' + data.layout);
  root.dataset.contentId = 'solutions.' + solution.slug;
  const hero = add(root, 'header', '', 'service-hero', 'hero');
  const back = link('← Todas as soluções', '/solucoes', hero);
  back.className = 'text-link';
  add(hero, 'p', data.label, 'eyebrow', 'label');
  add(hero, 'h1', data.title, '', 'title');
  add(hero, 'p', data.intro, 'service-lead', 'intro');
  contact(hero, solution);

  const story = add(root, 'section', '', 'service-story', 'argument');
  const storyText = add(story, 'div', '');
  add(storyText, 'h2', data.phrases[0], 'gradient-text', 'headline');
  add(storyText, 'p', data.argument, '', 'description');
  const examples = add(root, 'section', '', 'service-examples', 'possibilities');
  add(examples, 'h2', data.phrases[1] || 'Possibilidades', '', 'headline');
  const cards = add(examples, 'div', '', 'service-cards');
  for (const [index, item] of data.cards.entries()) {
    const card = add(cards, 'article', '', 'service-card', 'option-' + (index + 1));
    illuminate(card);
    add(card, 'h3', item.title);
    add(card, 'p', item.detail);
  }

  const approach = add(root, 'section', '', 'service-approach', 'approach');
  const approachText = add(approach, 'div', '');
  add(approachText, 'h2', data.phrases[2] || data.phrases[1], 'gradient-text', 'headline');
  add(approachText, 'p', data.approach, '', 'description');
  add(approach, 'p', data.caption, 'service-note', 'principle');

  const earlyDemo = ['studio', 'mobile', 'network', 'exchange', 'stack'].includes(data.layout);
  demonstration(earlyDemo ? story : approach, data);
  const cue = add(earlyDemo ? approach : story, 'figure', '', 'service-cue', 'illustration');
  add(cue, 'figcaption', earlyDemo ? data.states.at(-1)[0] : data.demoTitle);
  const trail = add(cue, 'ul', '', 'service-cue-trail');
  for (const [state] of data.states) add(trail, 'li', state);
  if (!earlyDemo) {
    root.insertBefore(approach, story);
    root.insertBefore(examples, story);
  }

  const footer = add(root, 'section', '', 'service-cta', 'closing');
  add(footer, 'p', data.phrases.at(-1), 'eyebrow', 'kicker');
  add(footer, 'h2', data.closing, '', 'headline');
  contact(footer, solution);
}
