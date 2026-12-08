const previewRuntime = (() => {
  const parentOrigin = new URL(document.currentScript.src).origin;
  const path = new URLSearchParams(location.search).get('page');
  const channel = new MessageChannel();
  const imageUrls = new Map();
  const selectors = {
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
        (block.image_id == null || (typeof block.image_id === 'string' && /^[0-9a-f]{32}$/.test(block.image_id)))) &&
      textMap(page.layout_text) && textMap(page.semantic_content);
  }

  const validPage = path === '/' ||
    /^\/solucoes(?:\/(sites|sistemas|aplicativos|ia|automacao|integracoes|dados|cloud|consultoria))?$/.test(path || '');
  let receiveContent;
  const content = new Promise(resolve => { receiveContent = resolve; });
  let initialized = false;
  let selected;
  let observer;
  let selectionTimer;
  const mark = document.createElement('style');
  mark.textContent = '[data-preview-selected]{outline:2px solid #60a5fa;outline-offset:-2px;scroll-margin-top:6rem}';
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
    function reveal() {
      selected = [...document.querySelectorAll(selectors[key])].find(node => node.getClientRects().length > 0);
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

  channel.port1.onmessage = ({ data }) => {
    if (!object(data)) return;
    if (!initialized && data.type === 'content' && data.path === path &&
        object(data.pages) && Object.values(data.pages).every(pageContent) &&
        object(data.site) && typeof data.site.email === 'string' &&
        typeof data.site.phone === 'string' && typeof data.site.about === 'string' &&
        (data.site.instagram == null || (typeof data.site.instagram === 'string' &&
          /^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}\/?$/.test(data.site.instagram))) &&
        Array.isArray(data.images) && data.images.every(entry => Array.isArray(entry) && entry.length === 2 &&
          typeof entry[0] === 'string' && /^[0-9a-f]{32}$/.test(entry[0]) && entry[1] instanceof Blob &&
          /^image\/(png|jpeg|webp)$/.test(entry[1].type) && entry[1].size <= 2 * 1024 * 1024)) {
      initialized = true;
      for (const [id, image] of data.images) imageUrls.set(id, URL.createObjectURL(image));
      receiveContent(data);
    } else if (!initialized && data.type === 'content') {
      channel.port1.postMessage({ type: 'invalid' });
    } else if (initialized && data.type === 'section' &&
               (data.key === null || (typeof data.key === 'string' && Object.hasOwn(selectors, data.key)))) {
      showSection(data.key);
    }
  };

  window.addEventListener('click', event => {
    const anchor = event.target.closest?.('a[href]');
    if (!anchor || event.defaultPrevented) return;
    event.preventDefault();
    const target = URL.parse(anchor.getAttribute('href'), parentOrigin + path);
    if (target?.origin === parentOrigin && target.pathname === path && target.hash) {
      scrollToPreviewNode(document.getElementById(target.hash.slice(1)));
    } else if (target?.origin === parentOrigin && !target.hash && !target.search &&
               (target.pathname === '/' || /^\/solucoes(?:\/[a-z-]+)?$/.test(target.pathname))) {
      channel.port1.postMessage({ type: 'navigate', path: target.pathname });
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
    path: validPage ? path : '/',
    image: id => imageUrls.get(id) || '/api/cms/images/' + encodeURIComponent(id),
    async request(endpoint, options) {
      if ((options?.method && options.method !== 'GET') || !['site', 'cms/pages'].includes(endpoint)) {
        throw new Error('Ação indisponível na prévia.');
      }
      const resolved = await content;
      return endpoint === 'site' ? resolved.site : resolved.pages;
    },
  };
})();
