const picker = document.querySelector('#page-select');
const editor = document.querySelector('#page-editor');
const blocks = document.querySelector('#blocks');
const pageStatus = document.querySelector('#page-status');
const builtInPages = {
  inicio: 'Início', sobre: 'Sobre nós', setores: 'Setores atendidos', cases: 'Cases',
  blog: 'Blog', contato: 'Contato', agendar: 'Agendar conversa',
  'servico-ia': 'Soluções com IA', 'servico-sistemas': 'Desenvolvimento de Sistemas',
  'servico-sites': 'Criação de Sites', 'servico-automacao': 'Automações de Processos',
  'servico-integracoes': 'Integrações e APIs', 'servico-cloud': 'Cloud e Banco de Dados',
  'servico-consultoria': 'Consultoria em Tecnologia',
};
let entries = {};
let originalBlocks = {};

async function loadOriginalPages() {
  const response = await fetch('/');
  if (!response.ok) return;
  const source = new DOMParser().parseFromString(await response.text(), 'text/html');
  for (const [slug, selector] of [['inicio', '#home-page'], ['servico-ia', '#service-page']]) {
    originalBlocks[slug] = [...source.querySelectorAll(selector + ' section')].map(section => {
      const heading = section.querySelector('h1, h2, h3')?.textContent.trim() || '';
      const text = [...section.querySelectorAll('p')].map(paragraph => paragraph.textContent.trim()).filter(Boolean).join('\n\n');
      return { heading, text };
    }).filter(block => block.heading || block.text);
  }
  const about = editor.ownerDocument.querySelector('#site-settings textarea').value;
  if (about) originalBlocks.sobre = [{ text: about }];
}

async function cms(endpoint, options = {}) {
  if (!adminKey.value) throw new Error('Informe a chave de administrador.');
  const response = await fetch(apiBase + '/api/cms/admin/' + endpoint, {
    ...options,
    headers: { ...options.headers, 'X-Admin-Api-Key': adminKey.value },
  });
  if (response.status === 401) throw new Error('Chave de administrador inválida.');
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : 'Confira os campos e tente novamente.');
  }
  return response.json();
}

function editableBlock(data = {}) {
  const block = document.createElement('fieldset');
  block.dataset.image = data.image_id || '';
  block.innerHTML = `
    <label>Título do bloco <input name="heading" maxlength="180"></label>
    <label>Texto <textarea name="text" rows="4" maxlength="10000"></textarea></label>
    <label>Imagem <input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label>
    <label>Descrição da imagem <input name="alt" maxlength="350"></label>
    <p class="image-status"></p>
    <div class="editor-actions"><button type="button" data-action="up">Subir</button>
    <button type="button" data-action="down">Descer</button>
    <button type="button" data-action="image">Remover imagem</button>
    <button type="button" data-action="block">Remover bloco</button></div>`;
  for (const key of ['heading', 'text', 'alt']) block.querySelector(`[name="${key}"]`).value = data[key] || '';
  block.querySelector('.image-status').textContent = block.dataset.image ? 'Imagem salva neste bloco.' : '';
  blocks.append(block);
}

function selectPage(slug) {
  const entry = entries[slug];
  const draft = entry?.draft;
  editor.elements.slug.value = slug;
  editor.elements.slug.readOnly = !!slug;
  editor.elements.title.value = draft?.title || builtInPages[slug] || '';
  editor.elements.show_in_menu.checked = draft?.show_in_menu || false;
  blocks.replaceChildren();
  for (const block of draft?.blocks || originalBlocks[slug] || []) editableBlock(block);
  document.querySelector('#unpublish').disabled = !entry?.published;
  pageStatus.textContent = !slug ? 'Nova página' : entry?.published ? 'Página publicada' : entry ? 'Rascunho salvo' : 'Conteúdo padrão do site';
}

async function refreshPages(slug = 'inicio') {
  entries = await cms('pages');
  picker.replaceChildren(new Option('Nova página', ''));
  for (const [id, title] of Object.entries({ ...builtInPages, ...Object.fromEntries(Object.entries(entries).map(([id, entry]) => [id, entry.draft.title])) })) {
    picker.add(new Option(title, id));
  }
  picker.value = slug;
  selectPage(slug);
  document.querySelector('#page-tools').hidden = false;
}

document.querySelector('#load-pages').onclick = async () => {
  try {
    await loadOriginalPages().catch(() => {});
    await refreshPages();
  } catch (error) {
    pageStatus.textContent = error.message;
  }
};
picker.onchange = () => selectPage(picker.value);
document.querySelector('#new-page').onclick = () => { picker.value = ''; selectPage(''); };
document.querySelector('#add-block').onclick = () => editableBlock();
blocks.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const block = button.closest('fieldset');
  if (button.dataset.action === 'up') block.previousElementSibling?.before(block);
  if (button.dataset.action === 'down') block.nextElementSibling?.after(block);
  if (button.dataset.action === 'block') block.remove();
  if (button.dataset.action === 'image') {
    block.dataset.image = '';
    block.querySelector('[name="image"]').value = '';
    block.querySelector('.image-status').textContent = '';
  }
});

editor.addEventListener('submit', async event => {
  event.preventDefault();
  const fieldsets = [...blocks.children];
  const buttons = editor.querySelectorAll('button');
  for (const button of buttons) button.disabled = true;
  pageStatus.textContent = 'Salvando…';
  try {
    if (!adminKey.value) throw new Error('Informe a chave de administrador.');
    const content = [];
    for (const block of fieldsets) {
      const field = name => block.querySelector(`[name="${name}"]`);
      const image = field('image').files[0];
      const data = { heading: field('heading').value.trim(), text: field('text').value.trim(), alt: field('alt').value.trim() };
      if ((image || block.dataset.image) && !data.alt) throw new Error('Descreva a imagem antes de salvar.');
      if (image) {
        if (image.size > 2 * 1024 * 1024) throw new Error('A imagem deve ter até 2 MB.');
        const uploaded = await cms('images', { method: 'POST', headers: { 'Content-Type': image.type }, body: image });
        block.dataset.image = uploaded.id;
        field('image').value = '';
        block.querySelector('.image-status').textContent = 'Imagem salva neste bloco.';
      }
      content.push({ ...data, image_id: block.dataset.image || null });
    }
    const slug = editor.elements.slug.value.trim();
    const publish = event.submitter?.value === 'publish';
    await cms('pages/' + encodeURIComponent(slug), {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: editor.elements.title.value.trim(), show_in_menu: editor.elements.show_in_menu.checked, blocks: content, publish }),
    });
    await refreshPages(slug);
    pageStatus.textContent = publish ? 'Página publicada.' : 'Rascunho salvo.';
  } catch (error) {
    pageStatus.textContent = error.message;
  } finally {
    for (const button of buttons) button.disabled = false;
    document.querySelector('#unpublish').disabled = !entries[picker.value]?.published;
  }
});

document.querySelector('#unpublish').onclick = async () => {
  const slug = picker.value;
  if (!window.confirm('Retirar esta versão publicada?')) return;
  try {
    await cms('pages/' + encodeURIComponent(slug) + '/unpublish', { method: 'POST' });
    await refreshPages(slug);
    pageStatus.textContent = 'Versão publicada retirada.';
  } catch (error) {
    pageStatus.textContent = error.message;
  }
};
