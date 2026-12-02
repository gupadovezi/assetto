const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const publicDir = path.join(__dirname, '../public');
const read = file => fs.readFileSync(path.join(publicDir, file), 'utf8');
const { fields } = JSON.parse(read('cms-content-schema.json'));
const { getLayoutText, applyLayoutContent } = vm.runInNewContext(
  read('content.js') + '\n({ getLayoutText, applyLayoutContent })',
  { NodeFilter: { SHOW_TEXT: 4 }, URL }
);

test('the banner HTML binds all schema keys and retains the fallback values', () => {
  const hero = read('index.html').split('<!-- HERO -->')[1].split('<!-- TRUST -->')[0];
  const textFields = fields.filter(field => field.type !== 'url');
  const originals = textFields.map(field => field.default);
  const nodes = [...originals, 'Solicitar orçamento'].map(textContent => ({
    textContent, parentElement: { closest: () => null },
  }));
  const root = { ownerDocument: { createTreeWalker: () => ({ nextNode: () => nodes.shift() }) } };
  const legacy = getLayoutText(root);
  for (const [index, field] of textFields.entries()) {
    assert.ok(hero.includes('<!--cms:' + field.key + '-->' + field.default), field.key);
    assert.equal(legacy[index].key, field.legacyKey, field.key);
  }
  const firstCta = fields.find(field => field.key === 'home.hero.cta_primary.label');
  assert.equal(legacy.at(-1).key, firstCta.legacyKey.replace(/-1$/, '-2'));
  for (const field of fields.filter(field => field.type === 'url')) {
    assert.ok(hero.includes('href="' + field.default + '" data-cms-href="' + field.key + '"'));
  }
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
