const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '../public', name), 'utf8');
const bindings = () => vm.runInNewContext(
  read('content.js') + '\n' + read('visual-content.js') +
  '\n({ bindVisual, applyVisualContent, visualPropertiesAt, applyPreviewProperty, visualNodes })',
  { Node: { TEXT_NODE: 3 }, URL, publicPath: '/' },
);

test('selection chooses the innermost field and preserves its siblings', () => {
  const visual = bindings();
  const card = { nodeType: 1, textContent: 'Card', isConnected: true };
  const heading = { nodeType: 1, textContent: 'Título', isConnected: true, parentElement: card };
  const icon = { nodeType: 1, parentElement: heading };
  const sibling = { nodeType: 1, textContent: 'Descrição', parentElement: card };
  visual.bindVisual('inicio', 'card', card);
  visual.bindVisual('inicio', 'card.title', heading);
  const selected = visual.visualPropertiesAt(icon, [...visual.visualNodes]);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].key, 'card.title');
  assert.ok(visual.applyPreviewProperty(selected, 'card.title', '<em>Texto literal</em>'));
  assert.equal(heading.textContent, '<em>Texto literal</em>');
  assert.equal(sibling.textContent, 'Descrição');
  assert.equal(card.textContent, 'Card');
});

test('only properties registered for the current scope accept updates', () => {
  const visual = bindings();
  const link = {
    nodeType: 1, isConnected: true, href: '/solucoes',
    getAttribute() { return this.href; },
    setAttribute(_, value) { this.href = value; },
  };
  visual.bindVisual('cabecalho-site', 'navigation.work.href', link);
  const scoped = [...visual.visualNodes].filter(field => field.route === 'cabecalho-site');
  assert.equal(visual.applyPreviewProperty(scoped, 'navigation.work.href', 'javascript:alert(1)'), false);
  assert.equal(visual.applyPreviewProperty(scoped, 'unknown.href', '/#sobre'), false);
  assert.equal(link.href, '/solucoes');
  assert.equal(visual.applyPreviewProperty(scoped, 'navigation.work.href', '/#sobre'), true);
  assert.equal(link.href, '/#sobre');
});

test('records without new values keep the original rendering', () => {
  const visual = bindings();
  const node = { nodeType: 1, textContent: '  Título original ', isConnected: true };
  visual.bindVisual('servico-sites', 'hero.title', node);
  visual.applyVisualContent({ 'servico-sites': { layout_text: { old: 'Valor legado' } } });
  assert.equal(node.textContent, '  Título original ');
  visual.applyVisualContent({ 'servico-sites': { visual_content: { 'hero.title': 'Título novo' } } });
  assert.equal(node.textContent, '  Título novo ');
});
