const previewRuntime = (() => {
  const parentOrigin = new URL(document.currentScript.src).origin;
  const path = new URLSearchParams(location.search).get('page');
  const channel = new MessageChannel();
  const imageUrls = new Map();
  const selectors = {
    'shared.header': '.public-header',
    'shared.mega': '#solutions-menu',
    'shared.footer': '.public-footer',
    'shared.channels': '.footer-channels',
    'page.content': '#content-page',
    'page.form': '#content-page form[data-endpoint]',
    'catalog.hero': '[data-preview-section="catalog.hero"]',
    'catalog.cards': '[data-preview-section="catalog.cards"]',
    'catalog.closing': '[data-preview-section="catalog.closing"]',
    'service.hero': '.service-detail [data-content-field="hero"], #service-page [data-preview-section="service.hero"]',
    'service.argument': '.service-detail [data-content-field="argument"], #service-page [data-preview-section="service.argument"]',
    'service.demo': '.service-detail .service-scene',
    'service.possibilities': '.service-detail [data-content-field="possibilities"], #service-page [data-preview-section="service.possibilities"]',
    'service.approach': '.service-detail [data-content-field="approach"], #service-page [data-preview-section="service.approach"]',
    'service.illustration': '.service-detail [data-content-field="illustration"]',
    'service.closing': '.service-detail [data-content-field="closing"], #service-page [data-preview-section="service.closing"]',
  };
  for (const key of ['hero', 'principles', 'services', 'autonomy', 'process', 'about', 'contact']) {
    selectors['home.' + key] = '[data-cms-section="home.' + key + '"]';
  }

  function object(value) {
    return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
  }

  function textMap(value) {
    return value == null || (object(value) && Object.values(value).every(text => typeof text === 'string'));
  }

  function pageContent(page) {
    return object(page) && typeof page.title === 'string' && Array.isArray(page.blocks) &&
      page.blocks.length <= 50 && page.blocks.every(block => object(block) &&
        ['heading', 'text', 'alt'].every(key => typeof block[key] === 'string') &&
        [block.image_id, block.visual_id].every(id => id == null ||
          (typeof id === 'string' && /^[0-9a-f]{32}$/.test(id)))) &&
      textMap(page.layout_text) && textMap(page.semantic_content) && textMap(page.visual_content) &&
      (page.structure == null || validPageStructure(page.structure)) &&
      (page.appearance == null || (object(page.appearance) &&
        Object.keys(page.appearance).length <= 400 &&
        Object.values(page.appearance).every(validAppearanceStyle)));
  }

  function validChannels(value) {
    return value == null || (object(value) && !Object.hasOwn(value, 'form_recipient') &&
      !Object.hasOwn(value, 'booking_recipient') &&
      ['whatsapp_enabled', 'email_enabled', 'instagram_enabled', 'form_enabled']
        .every(key => typeof value[key] === 'boolean') &&
      ['whatsapp_country', 'whatsapp_area', 'whatsapp_number'].every(key =>
        typeof value[key] === 'string' && /^[0-9]{1,13}$/.test(value[key])) &&
      typeof value.email === 'string' && typeof value.email_subject === 'string' &&
      typeof value.whatsapp_message === 'string' && typeof value.form_label === 'string' &&
      textMap(value.whatsapp_service_messages) &&
      typeof value.instagram_url === 'string' && (!value.instagram_url ||
        /^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/.test(value.instagram_url)) &&
      ['/#contato', '/#agendar'].includes(value.form_destination));
  }

  const validPage = path === '/' ||
    /^\/#(?:blog|cases)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path || '') ||
    /^\/#(?:sobre|setores|contato|agendar|blog|cases|pagina\/[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(path || '') ||
    /^\/solucoes(?:\/(sites|sistemas|aplicativos|ia|automacao|integracoes|dados|cloud|consultoria))?$/.test(path || '');
  let receiveContent;
  const content = new Promise(resolve => { receiveContent = resolve; });
  let initialized = false;
  let selected;
  let observer;
  let selectionTimer;
  let contentScope;
  let mayEdit = false;
  let editing = false;
  let openingSection = false;
  let visualFocus;
  let hovered;
  let visualObserver;
  const keyboardTargets = new Map();
  const mark = document.createElement('style');
  mark.textContent = `
    [data-preview-selected]{outline:2px solid #60a5fa;outline-offset:-2px;scroll-margin-top:6rem}
    [data-visual-hover]{outline:1px dashed #93c5fd;outline-offset:2px;cursor:crosshair}
    [data-visual-focus]{outline:2px solid #60a5fa;outline-offset:3px}
    html[data-visual-editing]{overflow-anchor:none}
  `;
  document.head.append(mark);

  function scrollToPreviewNode(node) {
    if (!node) return;
    const header = document.querySelector('body > header');
    const inset = (header?.getBoundingClientRect().height || 0) + 12;
    window.scrollTo({ top: window.scrollY + node.getBoundingClientRect().top - inset, behavior: 'instant' });
  }

  function showSection(key) {
    observer?.disconnect();
    clearTimeout(selectionTimer);
    selected?.removeAttribute('data-preview-selected');
    selected = null;
    if (key === null) return;
    if (key === 'shared.mega') {
      openingSection = true;
      const mobileMenu = document.querySelector('[data-action="toggleMenu"]');
      if (mobileMenu?.getClientRects().length && mobileMenu.getAttribute('aria-expanded') === 'false') {
        mobileMenu.click();
      }
      const toggle = document.querySelector('#solutions-toggle');
      if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click();
      openingSection = false;
    }
    function reveal() {
      const target = selectors[key] || (typeof key === 'string' && /^block\.[a-f0-9]{32}$/.test(key)
        ? '[data-structure-block="' + key + '"]' : null);
      if (!target) return false;
      selected = [...document.querySelectorAll(target)].find(node => node.getClientRects().length > 0);
      if (!selected) return false;
      observer?.disconnect();
      clearTimeout(selectionTimer);
      selected.setAttribute('data-preview-selected', '');
      scrollToPreviewNode(selected);
      channel.port1.postMessage({ type: 'section', key, found: true });
      return true;
    }
    if (reveal()) return;
    observer = new MutationObserver(reveal);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    selectionTimer = setTimeout(() => {
      observer.disconnect();
      channel.port1.postMessage({ type: 'section', key, found: false });
    }, 5000);
  }

  function scopedProperties() {
    return [...visualNodes].filter(field => field.route === contentScope && field.element.isConnected);
  }

  function syncKeyboardTargets() {
    const styled = [...(appearanceTargets.get(contentScope)?.values() || [])];
    for (const { element } of [...scopedProperties(), ...styled]) {
      if (!element.isConnected) continue;
      if (keyboardTargets.has(element)) continue;
      keyboardTargets.set(element, element.getAttribute('tabindex'));
      element.setAttribute('tabindex', '0');
    }
  }

  function setEditMode(enabled) {
    editing = enabled;
    document.documentElement.toggleAttribute('data-visual-editing', enabled);
    if (editing) {
      syncKeyboardTargets();
      visualObserver ||= new MutationObserver(syncKeyboardTargets);
      visualObserver.observe(document.body, { childList: true, subtree: true });
      return;
    }
    visualObserver?.disconnect();
    visualFocus?.removeAttribute('data-visual-focus');
    hovered?.removeAttribute('data-visual-hover');
    for (const [node, previous] of keyboardTargets) {
      if (previous === null) node.removeAttribute('tabindex');
      else node.setAttribute('tabindex', previous);
    }
    keyboardTargets.clear();
  }

  function selectVisual(target) {
    const fields = visualPropertiesAt(target, scopedProperties());
    let styled = null;
    for (let node = target; node && !styled; node = node.parentElement) {
      const item = appearanceBindings.get(node);
      if (item?.route === contentScope) styled = item;
    }
    showSection(null);
    visualFocus?.removeAttribute('data-visual-focus');
    visualFocus = fields[0]?.element || styled?.element;
    visualFocus?.setAttribute('data-visual-focus', '');
    const anchor = target.closest('a[href]');
    const centralized = Boolean((anchor && isCommercialDestination(anchor.getAttribute('href'))) || target.closest(
      '[data-whatsapp], [data-email], [data-footer-instagram], [data-contact-options], ' +
      '[data-form-call], .nav-cta, a[aria-haspopup="dialog"]',
    ));
    let section = null;
    for (let node = target; !section && node && node !== document.body; node = node.parentElement) {
      section = Object.keys(selectors).find(key => node.matches(selectors[key])) || null;
    }
    channel.port1.postMessage({
      type: 'visual-selection', section, centralized,
      tag: (visualFocus || target).tagName.toLowerCase(),
      appearance: styled ? selectedAppearance(styled) : null,
      fields: fields.map(field => ({ key: field.key, value: field.read(), fallback: field.fallback })),
    });
  }

  function matchingScope(scope) {
    if (typeof scope !== 'string' || scope.length > 100) return false;
    if (path === '/') return ['inicio', 'cabecalho-site', 'rodape-site', 'site.canais', 'site.identidade'].includes(scope);
    if (path === '/solucoes') return scope === 'site.catalogo';
    if (path.startsWith('/solucoes/')) return scope === 'servico-' + path.slice(10);
    return scope === path.replace(/^\/#(?:pagina\/)?/, '');
  }

  channel.port1.onmessage = ({ data }) => {
    if (!object(data)) return;
    if (!initialized && data.type === 'content' && data.path === path &&
        object(data.pages) && Object.values(data.pages).every(pageContent) &&
        object(data.site) && typeof data.site.email === 'string' &&
        typeof data.site.phone === 'string' && typeof data.site.about === 'string' &&
        validChannels(data.site.channels) &&
        (data.site.instagram == null || (typeof data.site.instagram === 'string' &&
          /^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/.test(data.site.instagram))) &&
        (data.collection == null || (['/#blog', '/#cases'].includes(path) &&
          Array.isArray(data.collection) && data.collection.every(item => object(item) &&
            typeof item.title === 'string' && typeof item.slug === 'string'))) &&
        (data.article == null || (/^\/#(?:blog|cases)\/[a-z0-9-]+$/.test(path) &&
          object(data.article) && textMap(data.article) &&
          typeof data.article.title === 'string' && typeof data.article.slug === 'string')) &&
        Array.isArray(data.images) && data.images.every(entry => Array.isArray(entry) && entry.length === 2 &&
          typeof entry[0] === 'string' && /^[0-9a-f]{32}$/.test(entry[0]) && entry[1] instanceof Blob &&
          /^image\/(png|jpeg|webp|avif|gif)$/.test(entry[1].type) && entry[1].size <= 2 * 1024 * 1024)) {
      initialized = true;
      contentScope = matchingScope(data.scope) ? data.scope : null;
      mayEdit = data.allowEdit === true;
      for (const [id, image] of data.images) imageUrls.set(id, URL.createObjectURL(image));
      receiveContent(data);
    } else if (!initialized && data.type === 'content') {
      channel.port1.postMessage({ type: 'invalid' });
    } else if (initialized && data.type === 'section' &&
               (data.key === null || (typeof data.key === 'string' &&
                 (Object.hasOwn(selectors, data.key) || /^block\.[a-f0-9]{32}$/.test(data.key))))) {
      showSection(data.key);
    } else if (initialized && mayEdit && contentScope &&
               data.type === 'visual-mode' && typeof data.enabled === 'boolean') {
      setEditMode(data.enabled);
    } else if (initialized && editing && data.type === 'visual-value' &&
               typeof data.key === 'string' && typeof data.value === 'string' && data.value.length <= 10000) {
      applyPreviewProperty(scopedProperties(), data.key, data.value);
    } else if (initialized && mayEdit && data.type === 'structure-value' &&
               validPageStructure(data.structure)) {
      applyPageStructure(contentScope, data.structure);
    } else if (initialized && editing && data.type === 'media-blob' &&
               typeof data.id === 'string' && /^[a-f0-9]{32}$/.test(data.id) &&
               data.blob instanceof Blob && /^image\/(png|jpeg|webp|avif|gif)$/.test(data.blob.type) &&
               data.blob.size <= 2 * 1024 * 1024) {
      if (!imageUrls.has(data.id)) imageUrls.set(data.id, URL.createObjectURL(data.blob));
    } else if (initialized && editing && data.type === 'appearance-value' &&
               typeof data.key === 'string' && data.key.length <= 150 && validAppearanceStyle(data.style)) {
      if (data.style.icon) {
        ensureAppearanceIcons().then(() => {
          if (editing && Object.hasOwn(appearanceIcons, data.style.icon)) {
            updateLiveAppearance(contentScope, data.key, data.style);
          }
        }).catch(() => {});
      } else {
        updateLiveAppearance(contentScope, data.key, data.style);
      }
    }
  };

  document.addEventListener('pointerover', event => {
    if (!editing || !(event.target instanceof Element)) return;
    hovered?.removeAttribute('data-visual-hover');
    hovered = visualPropertiesAt(event.target, scopedProperties())[0]?.element;
    for (let node = event.target; !hovered && node; node = node.parentElement) {
      if (appearanceBindings.get(node)?.route === contentScope) hovered = node;
    }
    hovered?.setAttribute('data-visual-hover', '');
  });
  document.addEventListener('pointerleave', () => hovered?.removeAttribute('data-visual-hover'));
  document.addEventListener('click', event => {
    if (!editing || openingSection || !(event.target instanceof Element)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    selectVisual(event.target);
  }, true);
  document.addEventListener('keydown', event => {
    if (!editing || !['Enter', ' '].includes(event.key) ||
        !(event.target instanceof Element) || !keyboardTargets.has(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    selectVisual(event.target);
  }, true);

  window.addEventListener('click', event => {
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || event.defaultPrevented) return;
    event.preventDefault();
    const target = URL.parse(anchor.getAttribute('href'), parentOrigin + path);
    if (target?.origin === parentOrigin && target.pathname === path.split('#')[0] &&
        target.hash && document.getElementById(target.hash.slice(1))) {
      scrollToPreviewNode(document.getElementById(target.hash.slice(1)));
    } else if (target?.origin === parentOrigin && !target.search &&
               (target.pathname === '/' || /^\/solucoes(?:\/[a-z-]+)?$/.test(target.pathname))) {
      channel.port1.postMessage({ type: 'navigate', path: target.pathname + target.hash });
    } else {
      channel.port1.postMessage({ type: 'blocked' });
    }
  });
  for (const type of ['auxclick', 'contextmenu']) {
    window.addEventListener(type, event => {
      if (event.target.closest?.('a[href]')) event.preventDefault();
    });
  }
  document.addEventListener('submit', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    channel.port1.postMessage({ type: 'blocked' });
  }, true);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      channel.port1.postMessage({ type: 'escape' });
    }
  });

  if (validPage && window.parent !== window) {
    window.parent.postMessage({ type: 'assetto-preview-ready', path }, parentOrigin, [channel.port2]);
  }
  return {
    path: validPage ? path.split('#')[0] : '/',
    fragment: validPage ? (path.split('#')[1] || '') : '',
    returnToHome: () => channel.port1.postMessage({ type: 'navigate', path: '/' }),
    image: (id, variant) => imageUrls.get(id) || '/api/cms/images/' + encodeURIComponent(id) +
      (variant ? '?variant=' + variant : ''),
    async request(endpoint, options) {
      const isCollection = (endpoint === 'blog' || endpoint === 'cases') && path === '/#' + endpoint;
      const isArticle = /^(?:blog|cases)\/[a-z0-9-]+$/.test(endpoint) && path === '/#' + endpoint;
      if ((options?.method && options.method !== 'GET') ||
          (!isArticle && !isCollection && !['site', 'cms/pages'].includes(endpoint))) {
        throw new Error('Ação indisponível na prévia.');
      }
      const resolved = await content;
      if (isCollection) return resolved.collection || [];
      if (isArticle && resolved.article) return resolved.article;
      return endpoint === 'site' ? resolved.site : resolved.pages;
    },
  };
})();
