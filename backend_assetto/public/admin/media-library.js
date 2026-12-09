const libraryPanel = document.querySelector('#media-library');
const mediaDialog = document.querySelector('#media-dialog');
const mediaStatus = document.querySelector('#media-status');
const mediaItems = document.querySelector('#media-items');
const mediaFileInput = document.querySelector('#media-files');
const mediaSearch = document.querySelector('#media-search');
const mediaCategory = document.querySelector('#media-category');
const mediaOrder = document.querySelector('#media-order');
const mediaView = document.querySelector('#media-view');
const mediaMeta = document.querySelector('#media-details');
const mediaActions = document.querySelector('#media-actions');
const mediaDetail = document.querySelector('#media-detail');
const mediaAccept = 'image/jpeg,image/png,image/webp,image/avif,image/gif';
const mediaBytes = value => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value);
let listedMedia = [];
let selectedMedia = null;
let pickMedia = null;
let libraryRevision = 0;
let libraryLoaded = false;
let mediaBusy = false;
const thumbnailObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    thumbnailObserver.unobserve(entry.target);
    showPrivateMedia(entry.target, entry.target.dataset.imageId, 'thumbnail');
  }
});

async function showPrivateMedia(image, id, variant) {
  try {
    const blob = await privateImage(id, variant);
    if (!image.isConnected || image.dataset.imageId !== id) return;
    const url = URL.createObjectURL(blob);
    const release = () => URL.revokeObjectURL(url);
    image.addEventListener('load', release, { once: true });
    image.addEventListener('error', release, { once: true });
    image.src = url;
  } catch {
    if (image.isConnected) image.alt = 'Prévia indisponível';
  }
}

async function uploadMedia(file) {
  if (!file.size || file.size > 2 * 1024 * 1024) throw new Error('Selecione uma imagem de até 2 MiB.');
  const extensions = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' };
  const mime = file.type || extensions[file.name.split('.').at(-1).toLowerCase()];
  if (!mediaAccept.split(',').includes(mime)) throw new Error('Use JPEG, PNG, WebP, AVIF ou GIF estático.');
  return adminRequest('cms/admin/images', 'POST', file, mime, { 'X-Image-Name': encodeURIComponent(file.name) });
}

function moveLibrary() {
  const host = document.querySelector(pickMedia ? '#media-dialog-content' : '#media-screen');
  if (libraryPanel.parentElement !== host) host.append(libraryPanel);
  libraryPanel.hidden = !pickMedia && location.hash !== '#site.midia';
}

function chooseMedia(callback) {
  pickMedia = callback;
  selectedMedia = null;
  moveLibrary();
  mediaDialog.showModal();
  loadMedia();
  mediaSearch.focus();
}

mediaDialog.addEventListener('close', () => { pickMedia = null; selectedMedia = null; moveLibrary(); });

async function loadMedia() {
  const revision = ++libraryRevision;
  libraryLoaded = false;
  thumbnailObserver.disconnect();
  mediaItems.replaceChildren();
  mediaDetail.hidden = true;
  mediaStatus.textContent = 'Carregando biblioteca…';
  try {
    const result = await adminRequest('cms/admin/images');
    if (revision !== libraryRevision) return;
    listedMedia = result.images;
    libraryLoaded = true;
    if (!listedMedia.some(item => item.id === selectedMedia)) selectedMedia = null;
    const used = result.used_bytes < 1048576
      ? mediaBytes(result.used_bytes / 1024) + ' KiB' : mediaBytes(result.used_bytes / 1048576) + ' MiB';
    mediaStatus.textContent = listedMedia.length
      ? used + ' de ' + mediaBytes(result.limit_bytes / 1048576) + ' MiB na biblioteca'
      : 'Biblioteca vazia. Envie uma imagem para começar.';
    const previous = mediaCategory.value;
    mediaCategory.replaceChildren();
    make('option', 'Todas as categorias', mediaCategory).value = '';
    for (const name of [...new Set(listedMedia.map(item => item.category).filter(Boolean))].sort()) {
      make('option', name, mediaCategory).value = name;
    }
    if ([...mediaCategory.options].some(option => option.value === previous)) mediaCategory.value = previous;
    renderMediaList();
    renderMediaDetail();
  } catch (error) {
    if (revision !== libraryRevision) return;
    mediaStatus.textContent = 'Não foi possível carregar a biblioteca. ' + error.message;
    mediaButton(mediaItems, 'Tentar novamente', loadMedia);
  }
}

function imageState(item) {
  return { published: 'Publicada', draft: 'Em rascunho', history: 'Retida no histórico', private: 'Privada' }[item.state];
}

function renderMediaList() {
  if (!libraryLoaded) return;
  thumbnailObserver.disconnect();
  mediaItems.replaceChildren();
  mediaItems.dataset.view = mediaView.value;
  const query = mediaSearch.value.trim().toLocaleLowerCase('pt-BR');
  const visible = listedMedia.filter(item => item.name.toLocaleLowerCase('pt-BR').includes(query) &&
    (!mediaCategory.value || item.category === mediaCategory.value));
  visible.sort((a, b) => {
    if (mediaOrder.value === 'size') return b.size - a.size;
    if (mediaOrder.value === 'date') return (b.created || '').localeCompare(a.created || '');
    return a.name.localeCompare(b.name, 'pt-BR');
  });
  for (const item of visible) {
    const button = make('button', '', mediaItems);
    button.type = 'button';
    button.className = 'media-item';
    button.setAttribute('aria-pressed', String(item.id === selectedMedia));
    const image = make('img', '', button);
    image.dataset.imageId = item.id;
    image.width = image.height = 96;
    image.alt = '';
    thumbnailObserver.observe(image);
    make('strong', item.name, button);
    make('small', imageState(item) + ' · ' + mediaBytes(item.size / 1024) + ' KiB', button);
    button.onclick = () => {
      selectedMedia = item.id;
      for (const sibling of mediaItems.children) sibling.setAttribute('aria-pressed', String(sibling === button));
      renderMediaDetail();
    };
  }
  if (listedMedia.length && !visible.length) make('p', 'Nenhuma imagem corresponde aos filtros.', mediaItems);
}

function mediaButton(parent, name, callback) {
  const button = make('button', name, parent);
  button.type = 'button';
  button.className = 'secondary';
  button.onclick = callback;
  return button;
}

function renderMediaDetail() {
  mediaMeta.replaceChildren();
  mediaActions.replaceChildren();
  const item = listedMedia.find(asset => asset.id === selectedMedia);
  mediaDetail.hidden = !item;
  if (!item) return;
  const image = make('img', '', mediaMeta);
  image.dataset.imageId = item.id;
  image.alt = item.alt || item.name;
  showPrivateMedia(image, item.id, 'display');
  if (item.width && item.height) image.style.aspectRatio = item.width + '/' + item.height;
  make('p', [item.mime, item.width && item.height ? item.width + ' × ' + item.height + ' px' : 'Dimensões legadas',
    mediaBytes(item.size / 1024) + ' KiB', item.created ? new Date(item.created).toLocaleDateString('pt-BR') : 'Data indisponível',
    imageState(item)].join(' · '), mediaMeta);
  const refs = make('ul', '', mediaMeta);
  for (const ref of item.references) {
    const version = { published: 'publicado', draft: 'rascunho', history: 'versão histórica' }[ref.version];
    make('li', ref.page + ' · ' + ref.target + ' · ' + version, refs);
  }
  if (pickMedia) {
    mediaButton(mediaActions, 'Usar esta imagem', () => {
      const callback = pickMedia;
      mediaDialog.close();
      callback(item);
    });
    return;
  }
  const fields = {};
  for (const [key, label, limit] of [['name', 'Nome', 180], ['category', 'Categoria', 60],
    ['alt', 'Texto alternativo sugerido', 350], ['description', 'Descrição interna', 500]]) {
    const field = make('input', '', make('label', label, mediaMeta));
    field.value = item[key] || '';
    field.maxLength = limit;
    fields[key] = field;
  }
  mediaButton(mediaActions, 'Salvar metadados', async () => {
    try {
      await adminRequest('cms/admin/images/' + item.id, 'PUT',
        Object.fromEntries(Object.entries(fields).map(([name, input]) => [name, input.value.trim()])));
      await loadMedia();
    } catch (error) { mediaStatus.textContent = error.message; }
  });
  const remove = mediaButton(mediaActions, 'Excluir arquivo', async () => {
    if (!confirm('Excluir permanentemente “' + item.name + '” da biblioteca?')) return;
    try {
      await adminRequest('cms/admin/images/' + item.id, 'DELETE');
      await loadMedia();
    } catch (error) { mediaStatus.textContent = error.message; }
  });
  remove.disabled = item.references.length > 0;
}

async function uploadMediaBatch(files) {
  if (mediaBusy || !files.length) return;
  mediaBusy = true;
  mediaFileInput.disabled = true;
  const errors = [];
  try {
    for (const file of files) {
      mediaStatus.textContent = 'Enviando ' + file.name + '…';
      try {
        const result = await uploadMedia(file);
        selectedMedia = result.id;
      } catch (error) { errors.push(file.name + ' · ' + error.message); }
    }
    await loadMedia();
    if (errors.length) mediaStatus.textContent = errors.join(' / ');
  } finally {
    mediaBusy = false;
    mediaFileInput.disabled = false;
    mediaFileInput.value = '';
  }
}

mediaFileInput.onchange = () => uploadMediaBatch([...mediaFileInput.files]);
mediaSearch.oninput = mediaCategory.onchange = mediaOrder.onchange = mediaView.onchange = renderMediaList;
const mediaDrop = document.querySelector('#media-drop');
mediaDrop.ondragover = event => { event.preventDefault(); mediaDrop.classList.add('media-drag'); };
mediaDrop.ondragleave = () => mediaDrop.classList.remove('media-drag');
mediaDrop.ondrop = event => {
  event.preventDefault();
  mediaDrop.classList.remove('media-drag');
  uploadMediaBatch([...event.dataTransfer.files]);
};
