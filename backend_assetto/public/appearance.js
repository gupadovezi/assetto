const appearanceFonts = {
  Sora: 'Sora, system-ui, sans-serif',
  'IBM Plex Sans': '"IBM Plex Sans", system-ui, sans-serif',
  'JetBrains Mono': '"JetBrains Mono", monospace',
  'system-ui': 'system-ui, sans-serif',
};
const colorPattern = /^#[a-f0-9]{8}$/i;
const appearanceTargets = new Map();
const appearanceBindings = new WeakMap();
let appearancePages = {};

function cssColor(value) {
  return typeof value === 'string' && colorPattern.test(value) ? value : null;
}

function numericStyle(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function cssBackground(value) {
  if (cssColor(value)) return value;
  if (!value || !['linear', 'radial'].includes(value.kind) || !numericStyle(value.angle, 0, 360) ||
      !Array.isArray(value.stops) || value.stops.length < 2 || value.stops.length > 8) return null;
  let previous = -1;
  const colors = [];
  for (const point of value.stops) {
    if (!point || !cssColor(point.color) || !numericStyle(point.position, 0, 100) || point.position < previous) {
      return null;
    }
    previous = point.position;
    colors.push(point.color + ' ' + point.position + '%');
  }
  return value.kind === 'linear'
    ? 'linear-gradient(' + value.angle + 'deg, ' + colors.join(', ') + ')'
    : 'radial-gradient(ellipse at center, ' + colors.join(', ') + ')';
}

const colorsForStyle = {
  color: 'color', border_color: 'border-color', hover_background: '--appearance-hover',
  title_color: '--appearance-card-title', description_color: '--appearance-card-description',
  accent: '--public-accent', icon_color: '--appearance-icon-color',
};
const numbersForStyle = {
  padding: ['padding', 0, 96, 'px'], margin: ['margin-block', 0, 96, 'px'],
  gap: ['gap', 0, 96, 'px'], radius: ['border-radius', 0, 96, 'px'],
  border_width: ['border-width', 0, 8, 'px'], max_width: ['max-width', 240, 1600, 'px'],
  min_height: ['min-height', 0, 480, 'px'], line_height: ['line-height', 1, 2.5, ''],
  tracking: ['letter-spacing', -2, 8, 'px'], icon_size: ['--appearance-icon-size', 12, 64, 'px'],
  icon_stroke: ['--appearance-icon-stroke', 0.5, 4, ''], icon_opacity: ['--appearance-icon-opacity', 0, 1, ''],
};
const illuminatedCards = [
  ['.principle-card', '--principle-glow'], ['.mega-card', '--mega-glow'],
  ['.catalog-card', '--catalog-glow'], ['.solution-card', '--card-color'],
  ['.service-card', '--service-glow'],
];

function styleDeclarations(settings) {
  const rules = {};
  for (const [key, name] of Object.entries(colorsForStyle)) {
    if (cssColor(settings[key])) rules[name] = settings[key];
  }
  for (const [key, [name, min, max, unit]] of Object.entries(numbersForStyle)) {
    const value = settings[key];
    if (numericStyle(value, min, max)) rules[name] = value + unit;
  }
  const background = cssBackground(settings.background);
  if (background) rules.background = background;
  if (Object.hasOwn(appearanceFonts, settings.font)) rules['font-family'] = appearanceFonts[settings.font];
  if (numericStyle(settings.font_size, 12, 88)) {
    const size = settings.font_size;
    rules['font-size'] = 'clamp(' + Math.max(12, Math.round(size * .64)) +
      'px, ' + Math.max(2.4, size / 12) + 'vw, ' + size + 'px)';
    rules['--appearance-heading-size'] = rules['font-size'];
  }
  if ([400, 500, 600, 700, 800].includes(settings.weight)) rules['font-weight'] = String(settings.weight);
  if (['start', 'center', 'end'].includes(settings.align)) rules['text-align'] = settings.align;
  if (['normal', 'italic'].includes(settings.font_style)) rules['font-style'] = settings.font_style;
  if (['none', 'underline', 'line-through'].includes(settings.decoration)) {
    rules['text-decoration'] = settings.decoration;
  }
  if (settings.border_width > 0 && settings.border_width <= 8) rules['border-style'] = 'solid';
  const shadows = { none: 'none', soft: '0 5px 16px #0005', raised: '0 12px 32px #0008' };
  if (Object.hasOwn(shadows, settings.shadow)) rules['box-shadow'] = shadows[settings.shadow];
  return rules;
}

function validAppearanceStyle(style) {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return false;
  const enums = {
    font: Object.keys(appearanceFonts), weight: [400, 500, 600, 700, 800],
    align: ['start', 'center', 'end'], font_style: ['normal', 'italic'],
    decoration: ['none', 'underline', 'line-through'], shadow: ['none', 'soft', 'raised'],
    motion: ['on', 'off'],
  };
  return Object.entries(style).every(([key, value]) => {
    if (key === 'media') return validMediaPlacement(value);
    if (Object.hasOwn(colorsForStyle, key) || ['primary', 'secondary', 'surface', 'glow'].includes(key)) {
      return Boolean(cssColor(value));
    }
    if (Object.hasOwn(numbersForStyle, key)) {
      const [, min, max] = numbersForStyle[key];
      return numericStyle(value, min, max);
    }
    if (Object.hasOwn(enums, key)) return enums[key].includes(value);
    if (key === 'background' || key === 'institutional_gradient') {
      return (key === 'background' || typeof value === 'object') && Boolean(cssBackground(value));
    }
    if (key === 'font_size') return numericStyle(value, 12, 88);
    if (key === 'speed') return numericStyle(value, .5, 3);
    if (key === 'intensity') return numericStyle(value, 0, 1);
    return key === 'icon' && typeof value === 'string' && /^[a-z][a-z0-9-]{0,32}$/.test(value);
  });
}

function selectedAppearance(target) {
  const { individual, inherited } = effectiveAppearance(target);
  const node = target.element;
  const css = getComputedStyle(node);
  const elementIcon = Boolean(node.querySelector('svg, :scope > span[aria-hidden="true"]'));
  return {
    key: target.key, role: target.role, individual, inherited,
    originalMedia: target.role === 'image' && node.querySelector('[data-media-original]') ? {
      image_id: node.querySelector('[data-media-original]').dataset.mediaOriginal,
      alt: node.querySelector('[data-media-original]').alt,
    } : null,
    gap: /(?:flex|grid)/.test(css.display),
    defaults: {
      color: css.color, background: css.backgroundColor, border_color: css.borderTopColor,
      font_size: parseFloat(css.fontSize), weight: Number(css.fontWeight),
      radius: parseFloat(css.borderTopLeftRadius), padding: parseFloat(css.paddingTop),
      line_height: Number((parseFloat(css.lineHeight) / parseFloat(css.fontSize)).toFixed(2)),
    },
    icon: target.role === 'icon' || target.role === 'button' || (target.role === 'card' && elementIcon),
    motion: target.role === 'effect' || target.key === 'section:service.demo' ||
      target.role === 'section' || node.hasAttribute('data-light') ||
      illuminatedCards.some(([selector]) => node.matches(selector)),
  };
}

function iconGraphic(name) {
  const catalog = typeof appearanceIcons === 'undefined' ? {} : appearanceIcons;
  if (!Object.hasOwn(catalog, name)) return null;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [name, value] of Object.entries({
    viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  })) svg.setAttribute(name, value);
  for (const [tag, attrs] of catalog[name][2]) {
    const child = document.createElementNS(ns, tag);
    for (const [attribute, value] of Object.entries(attrs)) child.setAttribute(attribute, value);
    svg.append(child);
  }
  return svg;
}

let appearanceIconLoad;
function ensureAppearanceIcons() {
  if (typeof appearanceIcons !== 'undefined') return Promise.resolve();
  appearanceIconLoad ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/appearance-icons.js?v=538';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return appearanceIconLoad;
}

function updateIcon(target, settings) {
  const node = target.element;
  const slot = node.querySelector(':scope > .solution-icon, :scope > .principle-icon') || node;
  const requested = settings.icon;
  target.iconRequested = requested;
  const previous = slot.querySelector(':scope > [data-appearance-icon]');
  if (previous && previous.dataset.appearanceIcon === requested) return;
  previous?.remove();
  if (target.iconOriginal) target.iconOriginal.toggleAttribute('hidden', false);
  if (!requested) return;
  ensureAppearanceIcons().then(() => {
    if (target.iconRequested !== requested || !node.isConnected) return;
    const icon = iconGraphic(requested);
    if (!icon) return;
    slot.querySelector(':scope > [data-appearance-icon]')?.remove();
    target.iconOriginal ||= slot.querySelector(':scope > svg, :scope > span[aria-hidden="true"]');
    target.iconOriginal?.setAttribute('hidden', '');
    icon.dataset.appearanceIcon = requested;
    slot.prepend(icon);
  }).catch(() => {});
}

function applyDeclarations(target, rules) {
  for (const [property, [value, priority]] of target.originals) {
    if (Object.hasOwn(rules, property)) continue;
    if (value) target.element.style.setProperty(property, value, priority);
    else target.element.style.removeProperty(property);
    target.originals.delete(property);
  }
  for (const [property, value] of Object.entries(rules)) {
    if (!target.originals.has(property)) {
      target.originals.set(property, [
        target.element.style.getPropertyValue(property), target.element.style.getPropertyPriority(property),
      ]);
    }
    if (target.element.style.getPropertyValue(property) !== value) target.element.style.setProperty(property, value);
  }
}

function effectiveAppearance(target) {
  const global = appearancePages['site.identidade']?.appearance || {};
  const individual = appearancePages[target.route]?.appearance?.[target.key] || {};
  const inherited = { ...global[target.role] };
  if (target.role === 'image' && target.key.endsWith(':shared.logo')) {
    const variant = target.route === 'cabecalho-site' ? 'logo-header' : 'logo-footer';
    inherited.media = global[variant]?.media || global.logo?.media;
    if (!inherited.media) delete inherited.media;
  }
  if (target.role === 'icon') {
    const name = target.key.slice('icon:'.length);
    const card = appearanceTargets.get(target.route)?.get('card:' + name);
    if (card) {
      const style = effectiveAppearance(card).combined;
      for (const key of ['icon', 'icon_color', 'icon_size', 'icon_stroke', 'icon_opacity']) {
        if (style[key] != null) inherited[key] = style[key];
      }
    }
  }
  if (target.role === 'text' || target.role === 'heading') {
    const card = appearanceBindings.get(target.element.closest(
      '.principle-card,.solution-card,.autonomy-card,.catalog-card,.mega-card,.service-card'
    ));
    const colorKey = target.role === 'heading' ? 'title_color' : 'description_color';
    const cardColor = card?.role === 'card' ? effectiveAppearance(card).combined[colorKey] : null;
    inherited.font ||= global.body?.font;
    if (cardColor) inherited.color = cardColor;
    inherited.color ||= (target.role === 'text' ? global.body?.description_color : null) || global.body?.color;
    if (!inherited.font) delete inherited.font;
    if (!inherited.color) delete inherited.color;
  }
  if (target.role === 'card' && global.body?.surface && !inherited.background) inherited.background = global.body.surface;
  if (target.role === 'button' && target.element.classList.contains('primary') && global.body?.primary &&
      !inherited.background) inherited.background = global.body.primary;
  if (target.role === 'button' && target.element.classList.contains('secondary') && global.body?.secondary &&
      !inherited.background) inherited.background = global.body.secondary;
  return { individual, inherited, combined: { ...inherited, ...individual } };
}

function updateAppearanceTarget(target) {
  const { combined } = effectiveAppearance(target);
  const rules = styleDeclarations(combined);
  const node = target.element;
  const mediaKind = ['image', 'effect'].includes(target.role)
    ? (target.key.endsWith(':shared.logo') ? 'logo' : 'image') : 'background';
  if (combined.media || node.hasAttribute('data-media-active')) {
    paintMediaTarget(node, combined.media, mediaKind, cssBackground(combined.background));
  }
  const custom = Object.keys(rules).length > 0 || combined.icon || combined.motion || combined.speed ||
    typeof combined.intensity === 'number' || combined.glow;
  if (custom) node.dataset.appearanceStyled = target.role;
  else if (node.hasAttribute('data-appearance-styled')) node.removeAttribute('data-appearance-styled');
  if (target.role === 'card') {
    const glow = cssColor(combined.glow);
    const light = illuminatedCards.find(([selector]) => node.matches(selector));
    if (light && (glow || numericStyle(combined.intensity, 0, 1))) {
      const [, variable] = light;
      target.originalGlow ||= getComputedStyle(node).getPropertyValue(variable).trim();
      rules[variable] = 'color-mix(in srgb, ' + (glow || target.originalGlow) + ' ' +
        Math.round((combined.intensity ?? 1) * 100) + '%, transparent)';
    }
    if (numericStyle(combined.speed, .5, 3)) rules['transition-duration'] = 180 * combined.speed + 'ms';
  }
  if (target.role === 'effect') {
    if (cssColor(combined.glow)) rules['--appearance-glow'] = combined.glow;
    if (numericStyle(combined.intensity, 0, 1)) rules.opacity = String(combined.intensity);
    const rate = numericStyle(combined.speed, .5, 3) ? 1 / combined.speed : 1;
    if (rate !== 1 || target.animationRate) {
      target.animationRate = rate;
      if (!target.animationObserver) {
        const sync = () => requestAnimationFrame(() => {
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            for (const animation of node.getAnimations({ subtree: true })) {
              animation.updatePlaybackRate(target.animationRate);
            }
          }
        });
        target.animationObserver = new MutationObserver(sync);
        target.animationObserver.observe(node, { attributes: true, attributeFilter: ['class'], subtree: true });
        target.syncAnimation = sync;
      }
      target.syncAnimation();
    }
  }
  node.toggleAttribute('data-appearance-hover', Boolean(rules['--appearance-hover']));
  node.toggleAttribute('data-appearance-background', Boolean(rules.background));
  node.toggleAttribute('data-appearance-font-size', Boolean(rules['--appearance-heading-size']));
  node.toggleAttribute('data-appearance-text-color', Boolean(rules.color));
  node.toggleAttribute('data-appearance-glow', Boolean(rules['--appearance-glow']));
  const iconTarget = target.role === 'card' && appearanceTargets.get(target.route)?.get(
    'icon:' + target.key.slice('card:'.length)
  );
  for (const key of ['icon-color', 'icon-size', 'icon-stroke', 'icon-opacity', 'card-title', 'card-description']) {
    if (iconTarget && key.startsWith('icon-')) delete rules['--appearance-' + key];
    node.toggleAttribute('data-appearance-' + key, Boolean(rules['--appearance-' + key]));
  }
  if (target.motionOff !== (combined.motion === 'off')) {
    target.motionOff = combined.motion === 'off';
    node.toggleAttribute('data-appearance-still', target.motionOff);
  }
  if (Object.keys(rules).length || target.originals.size) applyDeclarations(target, rules);
  if (target.role === 'card') {
    for (const child of node.querySelectorAll('h2,h3,strong,p,small')) {
      const text = appearanceBindings.get(child);
      if (text?.role === 'text' || text?.role === 'heading') updateAppearanceTarget(text);
    }
  }
  if (iconTarget) updateAppearanceTarget(iconTarget);
  else if (combined.icon || target.iconRequested) updateIcon(target, combined);
}

function registerAppearance(route, role, name, element) {
  if (!element || appearanceBindings.has(element)) return;
  const key = role + ':' + name;
  const target = { route, role, key, element, originals: new Map(), motionOff: false };
  appearanceBindings.set(element, target);
  const routeTargets = appearanceTargets.get(route) || new Map();
  routeTargets.set(key, target);
  appearanceTargets.set(route, routeTargets);
  if (Object.keys(appearancePages).length) updateAppearanceTarget(target);
}

function registerContentAppearance(route, key, node) {
  const role = /^H[1-6]$/.test(node.tagName) ? 'heading'
    : node.matches('a, button') ? 'button' : 'text';
  if (!key.endsWith('.href')) registerAppearance(route, role, key, node);
  const match = /^(.*?cards\.[a-z0-9-]+)\.(?:title|description|needs|link)$/.exec(key);
  if (!match) return;
  const card = node.closest('.principle-card,.solution-card,.autonomy-card,.catalog-card,.mega-card,.service-card');
  if (card) {
    const icon = card.querySelector('.solution-icon,.principle-icon');
    if (icon) registerAppearance(route, 'icon', match[1], icon);
    registerAppearance(route, 'card', match[1], card);
  }
}

function registerPageAppearance(route, root) {
  const previous = appearanceBindings.get(root);
  if (previous && previous.route !== route) {
    applyDeclarations(previous, {});
    root.removeAttribute('data-appearance-styled');
    appearanceTargets.get(previous.route)?.delete(previous.key);
    appearanceBindings.delete(root);
  }
  registerAppearance(route, 'page', 'root', root);
}

function discoverAppearance() {
  registerPageAppearance('inicio', document.querySelector('#home-page'));
  registerPageAppearance('site.catalogo', document.querySelector('#catalog-page'));
  for (const row of document.querySelectorAll('[data-cms-section^="home."], [data-preview-section^="catalog."]')) {
    const key = row.dataset.cmsSection || row.dataset.previewSection;
    registerAppearance(key.startsWith('home.') ? 'inicio' : 'site.catalogo', 'section', key, row);
  }
  registerAppearance('cabecalho-site', 'section', 'shared.header', document.querySelector('.public-header'));
  registerAppearance('cabecalho-site', 'section', 'shared.mega', document.querySelector('#solutions-menu'));
  registerAppearance('rodape-site', 'section', 'shared.footer', document.querySelector('.public-footer'));
  registerAppearance('cabecalho-site', 'image', 'shared.logo', document.querySelector('.public-header .public-brand'));
  registerAppearance('rodape-site', 'image', 'shared.logo', document.querySelector('.public-footer .public-brand'));
  for (const [name, selector] of [
    ['contact.whatsapp', '#vamos-conversar [data-whatsapp]'],
    ['contact.options', '#vamos-conversar [data-contact-options]'],
    ['contact.form', '[data-form-call]'], ['hero.options', '#hero-contact-options'],
  ]) registerAppearance('inicio', 'button', name, document.querySelector(selector));
}

function registerCommercialStyle(channels, whatsapp, options) {
  const article = channels.closest('.service-detail');
  const catalog = channels.closest('.catalog-card, #catalog-contact-actions');
  if (!article && !catalog) return;
  const route = article ? 'servico-' + article.dataset.contentId.split('.').at(-1) : 'site.catalogo';
  const prefix = article ? channels.parentElement.dataset.contentField
    : catalog.id === 'catalog-contact-actions' ? 'closing' : 'cards.' + catalog.id;
  registerAppearance(route, 'button', prefix + '.whatsapp', whatsapp);
  registerAppearance(route, 'button', prefix + '.options', options);
}

const appearanceRoot = { element: document.documentElement, originals: new Map() };
function applyAppearance(pages) {
  appearancePages = pages;
  document.documentElement.removeAttribute('data-brand-pending');
  const body = pages['site.identidade']?.appearance?.body || {};
  const identity = pages['site.identidade']?.appearance;
  const favicon = identity?.favicon?.media || identity?.logo?.media;
  if (body.media || document.body?.hasAttribute('data-media-active')) {
    paintMediaTarget(document.body, body.media, 'background', cssBackground(body.background));
  }
  if (favicon || document.querySelector('link[data-media-favicon]')) paintFavicon(favicon);
  const rules = {};
  for (const [key, variable] of Object.entries({
    color: '--public-ink', description_color: '--public-copy', accent: '--public-accent',
    primary: '--appearance-primary', secondary: '--appearance-secondary', surface: '--appearance-surface',
    border_color: '--public-line',
  })) if (cssColor(body[key])) rules[variable] = body[key];
  if (cssColor(body.background)) rules['--public-bg'] = body.background;
  if (cssBackground(body.background)) rules['--appearance-body-background'] = cssBackground(body.background);
  if (cssBackground(body.institutional_gradient)) rules['--public-gradient'] = cssBackground(body.institutional_gradient);
  if (Object.hasOwn(appearanceFonts, body.font)) {
    rules['--appearance-body-font'] = appearanceFonts[body.font];
    rules['--public-heading'] = appearanceFonts[body.font];
  }
  if (Object.keys(rules).length || appearanceRoot.originals.size) applyDeclarations(appearanceRoot, rules);
  appearanceRoot.element.toggleAttribute('data-appearance-body-background', Boolean(rules['--appearance-body-background']));
  appearanceRoot.element.toggleAttribute('data-appearance-body-font', Boolean(rules['--appearance-body-font']));
  appearanceRoot.element.toggleAttribute('data-appearance-brand', Boolean(rules['--appearance-primary'] || rules['--appearance-secondary']));
  appearanceRoot.element.toggleAttribute('data-appearance-surface', Boolean(rules['--appearance-surface']));
  for (const targets of appearanceTargets.values()) {
    for (const [key, target] of targets) {
      if (target.element.isConnected) updateAppearanceTarget(target);
      else {
        target.animationObserver?.disconnect();
        targets.delete(key);
      }
    }
  }
}

function updateLiveAppearance(route, key, style) {
  const targets = appearanceTargets.get(route);
  const target = targets?.get(key);
  if (!target && !(route === 'site.identidade' &&
      ['body', 'heading', 'card', 'button', 'logo', 'logo-header', 'logo-footer', 'favicon',
        'logo-admin', 'logo-login'].includes(key))) return;
  if (!style || typeof style !== 'object' || Array.isArray(style)) return;
  const record = appearancePages[route] || {};
  appearancePages = { ...appearancePages, [route]: { ...record, appearance: { ...record.appearance, [key]: style } } };
  if (target) updateAppearanceTarget(target);
  else applyAppearance(appearancePages);
}
