const structureGroups = new Map();
const structureDrafts = new Map();

function validPageStructure(value) {
  return value === null || Boolean(value && !Array.isArray(value) &&
    Object.keys(value).every(key => ['order', 'hidden'].includes(key)) &&
    ['order', 'hidden'].every(key => Array.isArray(value[key]) && value[key].length <= 50 &&
      new Set(value[key]).size === value[key].length &&
      value[key].every(id => typeof id === 'string' && /^[a-z0-9.-]{1,60}$/.test(id))));
}

function registerStructureGroup(route, nodes, keyFor) {
  const items = new Map(nodes.map(node => [keyFor(node), node]).filter(([key]) => key));
  if (!items.size) return;
  const first = items.values().next().value;
  const group = { items, parent: first.parentElement, anchor: Array.from(items.values()).at(-1).nextSibling };
  for (const [key, node] of items) {
    if (key.startsWith('block.')) node.dataset.structureBlock = key;
  }
  const groups = (structureGroups.get(route) || []).filter(item => item.parent.isConnected && item.parent !== group.parent);
  structureGroups.set(route, [...groups, group]);
  if (structureDrafts.has(route)) applyPageStructure(route, structureDrafts.get(route));
}

function applyPageStructure(route, value) {
  if (!validPageStructure(value)) return;
  structureDrafts.set(route, value);
  for (const { parent, items, anchor } of structureGroups.get(route) || []) {
    if (!parent.isConnected) continue;
    const keys = [...items.keys()];
    const order = value?.order?.length === items.size && value.order.every(key => items.has(key))
      ? value.order : keys;
    const currently = [...parent.children].filter(node => [...items.values()].includes(node));
    if (order.some((key, i) => items.get(key) !== currently[i])) {
      const focused = document.activeElement;
      const top = scrollY;
      for (const key of order) parent.insertBefore(items.get(key), anchor?.parentNode === parent ? anchor : null);
      if (focused?.isConnected && focused !== document.body) focused.focus({ preventScroll: true });
      window.scrollTo(0, top);
    }
    for (const [key, node] of items) node.toggleAttribute('data-structure-hidden', Boolean(value?.hidden.includes(key)));
  }
}
