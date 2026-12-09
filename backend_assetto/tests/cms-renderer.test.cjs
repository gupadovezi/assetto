const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const publicDir = path.join(__dirname, '../public');
const read = file => fs.readFileSync(path.join(publicDir, file), 'utf8');
const { getLayoutText, applyLayoutContent, whatsappDestination, solutionCatalog } = vm.runInNewContext(
  read('content.js') + '\n({ getLayoutText, applyLayoutContent, whatsappDestination, solutionCatalog })',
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

test('WhatsApp is only offered for a configured national or international number', () => {
  for (const phone of ['(11) 91234-5678', '+55 (11) 91234-5678', '55 11 91234-5678']) {
    assert.equal(whatsappDestination(phone), 'https://wa.me/5511912345678');
  }
  for (const phone of ['', '1234', '(11) 1234-5678', '+00 1234-5678', 'https://example.com']) {
    assert.equal(whatsappDestination(phone), null);
  }
});

test('legacy title endings are separated from the new inline highlight', () => {
  const node = { textContent: '.' };
  const semantic = 'home.hero.title.last';
  const bindings = { fields: [{ node, key: 'suffix-1', semantic, original: '.', source: '.' }], links: [] };
  applyLayoutContent(bindings, { semantic_content: { [semantic]: 'pela sua empresa.' } });
  assert.equal(node.textContent, ' pela sua empresa.');
  applyLayoutContent(bindings);
  assert.equal(node.textContent, '.');
});

test('homepage keeps seven stable sections and all nine service cards', () => {
  const html = read('site-shell.html');
  assert.deepEqual([...html.matchAll(/data-cms-section="home\.([a-z]+)"/g)].map(m => m[1]),
    ['hero', 'principles', 'services', 'autonomy', 'process', 'about', 'contact']);
  assert.equal(solutionCatalog.length, 9);
  assert.equal(new Set(solutionCatalog.map(item => item.slug)).size, 9);
  for (const item of solutionCatalog) assert.ok(item.home && item.summary && item.description && item.needs && item.icon);
  assert.match(html, /id="home-solutions"/);
  assert.match(html, /id="mega-cards"/);
  assert.match(html, /id="catalog-cards"/);
  assert.doesNotMatch(html, /href="#blog"|data-endpoint="newsletter/);
  assert.doesNotMatch(html, /projetos entregues|tempo em tarefas manuais|AGENTE · ONLINE/);
});

test('all catalog destinations have their own copy, demonstration and cards', async () => {
  const { serviceCopy } = await import('../public/service-copy.js');
  assert.deepEqual(Object.keys(serviceCopy), Array.from(solutionCatalog, item => item.slug));
  assert.equal(new Set(Object.values(serviceCopy).map(copy => copy.layout)).size, 9);
  for (const copy of Object.values(serviceCopy)) {
    assert.ok(copy.title && copy.intro && copy.approach && copy.closing);
    assert.ok(copy.cards.length >= 6 && copy.cards.every(card => card.detail));
    assert.ok(copy.states.length >= 3);
  }
});

test('commercial destinations use configured channels and an editable service message', () => {
  const destinations = vm.runInNewContext(
    read('content.js') + '\n' + read('contact-dialog.js') + '\ncontactDestinations',
    { URL },
  );
  const solution = { slug: 'aplicativos', title: 'Aplicativos' };
  const emailOnly = destinations({ email: 'teste@example.com', phone: '' }, solution);
  assert.equal(emailOnly.whatsapp, null);
  assert.equal(emailOnly.instagram, null);
  assert.match(emailOnly.email, /^mailto:teste@example\.com\?subject=Aplicativos&body=/);
  const configured = destinations(
    { phone: '+55 (11) 91234-5678', instagram: 'https://www.instagram.com/example/' }, solution,
  );
  const whatsapp = new URL(configured.whatsapp);
  assert.equal(whatsapp.origin + whatsapp.pathname, 'https://wa.me/5511912345678');
  assert.match(whatsapp.searchParams.get('text'), /sobre um aplicativo/);
  assert.equal(configured.instagram, 'https://www.instagram.com/example/');
  const current = destinations({ phone: '+55 (11) 91234-5678', instagram: 'https://instagram.com/legacy',
    channels: {
      whatsapp_enabled: true, whatsapp_country: '55', whatsapp_area: '12', whatsapp_number: '912345678',
      whatsapp_message: 'Quero saber sobre {servico}.', email_enabled: true, email: 'hello+site@example.com',
      email_subject: 'Assunto padrão', instagram_enabled: false,
    },
  }, solution);
  assert.equal(new URL(current.whatsapp).pathname, '/5512912345678');
  assert.equal(new URL(current.whatsapp).searchParams.get('text'), 'Quero saber sobre um aplicativo.');
  assert.match(current.email, /^mailto:hello%2Bsite@example\.com\?subject=Assunto%20padr%C3%A3o/);
  assert.equal(current.instagram, null);
  assert.equal(current.instagramEnabled, false);
  assert.equal(destinations({ phone: '+55 (11) 91234-5678', channels: { whatsapp_enabled: false } }).whatsapp, null);
  const byService = destinations({ channels: {
    whatsapp_enabled: true, whatsapp_country: '55', whatsapp_area: '12', whatsapp_number: '912345678',
    whatsapp_message: 'Mensagem padrão.', whatsapp_service_messages: { aplicativos: 'Mensagem de aplicativos.' },
  } }, solution);
  assert.equal(new URL(byService.whatsapp).searchParams.get('text'), 'Mensagem de aplicativos.');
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
