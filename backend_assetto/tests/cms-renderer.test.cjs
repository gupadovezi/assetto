const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const publicDir = path.join(__dirname, '../public');
const read = file => fs.readFileSync(path.join(publicDir, file), 'utf8');
const { getLayoutText, applyLayoutContent } = vm.runInNewContext(
  read('content.js') + '\n({ getLayoutText, applyLayoutContent })',
  { NodeFilter: { SHOW_TEXT: 4 }, URL }
);

test('legacy text keys distinguish repeated labels by occurrence', () => {
  const nodes = ['Solicitar orçamento', 'Solicitar orçamento'].map(textContent => ({
    textContent, parentElement: { closest: () => null },
  }));
  const root = { ownerDocument: { createTreeWalker: () => ({ nextNode: () => nodes.shift() }) } };
  const legacy = getLayoutText(root);
  assert.match(legacy[0].key, /-1$/);
  assert.equal(legacy[1].key, legacy[0].key.replace(/-1$/, '-2'));
});

test('semantic, legacy and HTML apply in order while repeated text remains independent', () => {
  const original = 'Solicitar orçamento';
  const source = ' ' + original + ' ';
  const primary = { textContent: source };
  const repeated = { textContent: source };
  const semantic = 'home.hero.cta_primary.label';
  const key = 'old-1';
  const bindings = {
    fields: [
      { node: primary, key, semantic, original, source },
      { node: repeated, key: 'old-2', original, source },
    ],
    links: [],
  };
  applyLayoutContent(bindings, {
    layout_text: { [key]: 'Legado', 'old-2': 'Outra seção' },
    semantic_content: { [semantic]: '<strong>Semântico</strong>' },
  });
  assert.equal(primary.textContent, ' <strong>Semântico</strong> ');
  assert.equal(repeated.textContent, ' Outra seção ');
  applyLayoutContent(bindings, { layout_text: { [key]: 'Legado' } });
  assert.equal(primary.textContent, ' Legado ');
  applyLayoutContent(bindings);
  assert.equal(primary.textContent, source);
  assert.equal(repeated.textContent, source);
});

test('CTA keeps the original destination on invalid content or disabled layout', () => {
  const key = 'home.hero.cta_primary.href';
  let href = '#contato';
  const anchor = { getAttribute: () => href, setAttribute: (_, value) => { href = value; } };
  const bindings = { fields: [], links: [{ anchor, key, fallback: '#contato' }] };
  applyLayoutContent(bindings, { semantic_content: { [key]: 'https://example.com/contato' } });
  assert.equal(href, 'https://example.com/contato');
  applyLayoutContent(bindings, { semantic_content: { [key]: 'javascript:void(0)' } });
  assert.equal(href, '#contato');
  applyLayoutContent(bindings, {
    layout_enabled: false, semantic_content: { [key]: 'mailto:contato@example.com' },
  });
  assert.equal(href, '#contato');
});
