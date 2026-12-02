import { serviceCopy } from './service-copy.js?v=43';

function add(parent, tag, value, name, field) {
  const node = element(tag, value, parent);
  if (name) node.className = name;
  if (field) node.dataset.contentField = field;
  return node;
}

function contact(parent, solution) {
  const channels = add(parent, 'div', '', 'public-actions service-channels', 'contact');
  const fallback = link('Vamos conversar', '/#vamos-conversar', channels);
  fallback.className = 'public-button primary';
  const subject = solution.title;
  const request = solution.slug === 'aplicativos' ? 'o desenvolvimento de um aplicativo'
    : subject.replace(/^[A-ZÀ-Ú](?=[a-zà-ú])/, letter => letter.toLowerCase());
  const message = encodeURIComponent('Olá! Conheci a ASSETTO pelo site e gostaria de conversar sobre ' + request + '.');
  siteContent.then(data => {
    const whatsapp = whatsappDestination(data.phone);
    if (whatsapp) {
      fallback.href = whatsapp + '?text=' + message;
      fallback.textContent = 'Conversar pelo WhatsApp';
    }
    if (data.email) {
      const email = whatsapp ? link('Conversar por e-mail', '/', channels) : fallback;
      email.href = 'mailto:' + data.email + '?subject=' + encodeURIComponent(subject) + '&body=' + message;
      email.className = 'public-button ' + (whatsapp ? 'secondary' : 'primary');
      email.textContent = 'Conversar por e-mail';
    }
    const form = link('Outros canais', '/#vamos-conversar', channels);
    form.className = 'text-link';
  });
}

function screen(stage, state, index) {
  const frame = add(stage, 'div', '', 'demo-screen');
  add(frame, 'span', 'ASSETTO', 'demo-screen-brand');
  add(frame, 'strong', state[0]);
  add(frame, 'span', state[1], 'demo-screen-copy');
  const panels = add(frame, 'div', '', 'demo-screen-panels');
  for (let i = 0; i < index + 2; i++) add(panels, 'span', '');
}

function steps(stage, data, index, className) {
  const list = add(stage, 'ol', '', className);
  for (const [position, [title]] of data.states.entries()) {
    const item = add(list, 'li', title);
    if (position === index) item.className = 'demo-active';
  }
}

const draw = {
  studio(stage, data, index) {
    stage.dataset.device = ['desktop', 'tablet', 'phone'][index];
    screen(stage, data.states[index], index);
  },
  console(stage, data, index) {
    steps(stage, data, index, 'demo-rail');
    screen(stage, data.states[index], index);
  },
  mobile(stage, data, index) {
    screen(stage, data.states[(index + 1) % data.states.length], 1);
    screen(stage, data.states[index], index);
  },
  network(stage, data, index) {
    steps(stage, data, index, 'demo-network');
  },
  flow(stage, data, index) {
    steps(stage, data, index, 'demo-flow');
  },
  exchange(stage, data, index) {
    add(stage, 'span', 'Portal', 'demo-endpoint');
    add(stage, 'span', ['→', '←', '↻'][index], 'demo-packet');
    add(stage, 'span', 'Gestão', 'demo-endpoint');
  },
  analytics(stage, data, index) {
    const chart = add(stage, 'div', '', 'demo-chart');
    for (const height of [[42, 76, 54, 86, 70], [35, 59, 50, 70, 58], [49, 55, 62, 68, 74]][index]) {
      add(chart, 'span', '').style.setProperty('--bar', height + '%');
    }
  },
  stack(stage, data, index) {
    steps(stage, data, index, 'demo-stack');
  },
  roadmap(stage, data, index) {
    steps(stage, data, index, 'demo-roadmap');
  },
};

function demonstration(parent, data) {
  const demo = add(parent, 'figure', '', 'service-demo demo-' + data.layout, 'demonstration');
  illuminate(demo);
  add(demo, 'figcaption', data.demoTitle);
  add(demo, 'p', data.layout === 'analytics' ? 'Dados demonstrativos' : 'Demonstração conceitual', 'eyebrow demo-label');
  const stage = add(demo, 'div', '', 'demo-stage');
  stage.setAttribute('aria-hidden', 'true');
  const controls = add(demo, 'div', '', 'demo-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', data.demoTitle);
  const output = add(demo, 'p', '', 'demo-output');
  output.setAttribute('aria-live', 'polite');
  const buttons = data.states.map(([label], index) => {
    const button = add(controls, 'button', label);
    button.type = 'button';
    button.onclick = () => select(index);
    return button;
  });
  function select(index) {
    stage.replaceChildren();
    draw[data.layout](stage, data, index);
    buttons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
    output.textContent = data.states[index][1];
  }
  select(0);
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
  if (['console', 'flow', 'analytics'].includes(data.layout)) root.insertBefore(approach, examples);
  if (data.layout === 'roadmap') root.insertBefore(story, examples);
  contact(approach, solution);

  const footer = add(root, 'section', '', 'service-cta', 'closing');
  add(footer, 'p', data.phrases.at(-1), 'eyebrow', 'kicker');
  add(footer, 'h2', data.closing, '', 'headline');
  contact(footer, solution);
}
