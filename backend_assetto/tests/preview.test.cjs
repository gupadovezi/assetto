const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const publicDir = path.join(__dirname, '../public');
const read = name => fs.readFileSync(path.join(publicDir, name), 'utf8');
const controls = { addEventListener() {} };
const preview = vm.runInNewContext(
  read('content.js') + '\n' + read('admin/page-sections.js') + '\n' + read('admin/preview.js') +
  '\n({ pathForPreview, applyPreviewDraft, sectionsForPage })',
  {
    document: { querySelector: () => controls, addEventListener() {} },
    ResizeObserver: class { observe() {} },
    entries: { 'pagina-do-cms': {} },
  },
);

test('the eleven original previews remain available alongside existing CMS routes', () => {
  const slugs = ['sites', 'sistemas', 'aplicativos', 'ia', 'automacao', 'integracoes', 'dados', 'cloud', 'consultoria'];
  const routes = ['inicio', 'site.catalogo', ...slugs.map(slug => 'servico-' + slug)];
  assert.deepEqual(routes.map(preview.pathForPreview), ['/', '/solucoes', ...slugs.map(slug => '/solucoes/' + slug)]);
  for (const route of ['conta', 'servico-unknown', '../admin', 'toString', 'pagina-inexistente']) {
    assert.equal(preview.pathForPreview(route), null);
  }
  for (const route of ['sobre', 'setores', 'contato', 'agendar', 'blog', 'cases']) {
    assert.equal(preview.pathForPreview(route), '/#' + route);
  }
  assert.equal(preview.pathForPreview('pagina-do-cms'), '/#pagina/pagina-do-cms');
  assert.equal(preview.pathForPreview('rodape-site'), '/');
  assert.equal(preview.pathForPreview('cabecalho-site'), '/');
  assert.equal(preview.pathForPreview('site.canais'), '/');
  assert.deepEqual(Array.from(preview.sectionsForPage('cabecalho-site', [], null), row => row[2]),
    ['shared.header', 'shared.mega']);
  assert.deepEqual(Array.from(preview.sectionsForPage('rodape-site', [], null), row => row[2]),
    ['shared.footer', 'shared.channels']);
});

test('semantic and legacy draft values inherit unrelated published values', () => {
  const published = { layout_text: { old: 'Public', kept: 'Keep' }, semantic_content: { a: 'Public', b: 'Keep' } };
  const draft = { layout_text: { old: 'Draft' }, semantic_content: { a: 'Draft' } };
  const merged = preview.applyPreviewDraft(published, draft);
  assert.equal(merged.layout_text.old, 'Draft');
  assert.equal(merged.layout_text.kept, 'Keep');
  assert.equal(merged.semantic_content.a, 'Draft');
  assert.equal(merged.semantic_content.b, 'Keep');
  assert.equal(preview.applyPreviewDraft(published, { layout_text: null }).layout_text, null);
  assert.equal(published.layout_text.old, 'Public');
});

test('section links use stable keys and retain the two service orders', () => {
  const keys = route => Array.from(preview.sectionsForPage(route, [], null), row => row[2]);
  assert.deepEqual(keys('servico-sites'), [
    'service.hero', 'service.argument', 'service.demo', 'service.possibilities',
    'service.approach', 'service.illustration', 'service.closing',
  ]);
  assert.deepEqual(keys('servico-sistemas'), [
    'service.hero', 'service.approach', 'service.demo', 'service.possibilities',
    'service.argument', 'service.illustration', 'service.closing',
  ]);
});
