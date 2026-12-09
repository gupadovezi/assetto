const visualNodes = new Set();
let visualPages = {};

function bindVisual(route, key, node, binding = {}) {
  if (!node) return node;
  const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  if (typeof registerContentAppearance === 'function') registerContentAppearance(route, key, element);
  const isLink = key.endsWith('.href');
  const source = isLink ? node.getAttribute('href') : node.textContent;
  const property = {
    route, key, element, native: Boolean(binding.native),
    fallback: binding.fallback ?? source.trim(),
    read: binding.read || (() => (isLink ? node.getAttribute('href') : node.textContent).trim()),
    write: binding.write || (value => {
      if (isLink) {
        if (safeCmsDestination(value) && !value.startsWith('mailto:')) {
          node.setAttribute('href', publicPath.startsWith('/solucoes') && value.startsWith('#') ? '/' + value : value);
        }
      } else {
        node.textContent = source.replace(source.trim(), () => value);
      }
    }),
  };
  visualNodes.add(property);
  const value = visualPages[route]?.visual_content?.[key];
  if (!property.native && typeof value === 'string') property.write(value);
  return node;
}

function discoverVisualContent(layouts) {
  const comments = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
  for (let comment = comments.nextNode(); comment; comment = comments.nextNode()) {
    const match = /^v:([a-z0-9.-]+):([a-z0-9.]+)$/.exec(comment.data);
    if (match && comment.nextSibling?.nodeType === Node.TEXT_NODE) {
      bindVisual(match[1], match[2], comment.nextSibling);
    }
  }
  for (const link of document.querySelectorAll('[data-visual-link]')) {
    const [route, key] = link.dataset.visualLink.split(':');
    bindVisual(route, key, link);
  }
  for (const field of layouts.inicio.bindings.fields) {
    if (!field.semantic) continue;
    bindVisual('inicio', field.semantic, field.node, {
      native: true, fallback: field.original,
      write: value => applyLayoutContent({ fields: [field], links: [] }, {
        semantic_content: { [field.semantic]: value },
      }),
    });
  }
  for (const item of layouts.inicio.bindings.links) {
    bindVisual('inicio', item.key, item.anchor, {
      native: true, fallback: item.fallback,
      write: value => applyLayoutContent({ fields: [], links: [item] }, {
        semantic_content: { [item.key]: value },
      }),
    });
  }
}

function applyVisualContent(pages) {
  visualPages = pages;
  for (const field of visualNodes) {
    if (!field.element.isConnected) {
      visualNodes.delete(field);
      continue;
    }
    const value = visualPages[field.route]?.visual_content?.[field.key];
    if (!field.native && typeof value === 'string') field.write(value);
  }
}

function visualPropertiesAt(target, fields) {
  for (let node = target; node; node = node.parentElement) {
    const matches = fields.filter(field => field.element === node);
    if (matches.length) return matches;
  }
  return [];
}

function applyPreviewProperty(fields, key, value) {
  const field = fields.find(candidate => candidate.key === key);
  if (!field || typeof value !== 'string' || value.length > 10000 ||
      (key.endsWith('.href') && (!safeCmsDestination(value) || isCommercialDestination(value)))) return false;
  field.write(value);
  return true;
}
