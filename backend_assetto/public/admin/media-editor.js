function sendMediaAppearance(key, style, port) {
  if (!port || port !== previewPort) return;
  if (!style.media) {
    port.postMessage({ type: 'appearance-value', key, style });
    return;
  }
  const id = style.media.image_id;
  privateImage(id, 'display').then(blob => {
    if (port !== previewPort || pageAppearance[key] !== style) return;
    port.postMessage({ type: 'media-blob', id, blob });
    port.postMessage({ type: 'appearance-value', key, style });
  }).catch(error => {
    if (port === previewPort) previewStatus.textContent = error.message;
  });
}

function renderMediaInspector(parent, target) {
  const property = 'media';
  const [placement, origin] = currentStyle(property);
  const image = placement || target.originalMedia;
  const illustration = target.role === 'effect';
  const background = !['image', 'effect'].includes(target.role);
  const favicon = target.key === 'favicon';
  const logo = target.key.includes('logo');
  const screen = visualScope;
  let current = image;
  const note = make('p', image ? origin : background ? 'Fundo sem imagem.' : 'Imagem original do componente.', parent);
  const choose = item => {
    if (inspectorTarget !== target || visualScope !== screen) return;
    const { intrinsic_width, intrinsic_height, ...previous } = current || {};
    const dimensions = item.width && item.height
      ? { intrinsic_width: item.width, intrinsic_height: item.height } : {};
    editStyle(property, {
      ...previous, ...dimensions, image_id: item.id, alt: current?.alt || item.alt || '',
      decorative: background || favicon || logo || illustration || Boolean(current?.decorative),
    }, false);
    renderStyleTab();
  };
  const actions = make('div', '', parent);
  actions.className = 'media-editor-actions';
  mediaButton(actions, image ? 'Substituir pela biblioteca' : 'Selecionar da biblioteca', () => chooseMedia(choose));
  const upload = make('input', '', make('label', 'Enviar nova imagem', actions));
  upload.type = 'file';
  upload.accept = mediaAccept;
  upload.onchange = async () => {
    if (!upload.files[0]) return;
    imageUploads++;
    upload.disabled = true;
    try {
      note.textContent = 'Enviando imagem…';
      const result = await uploadMedia(upload.files[0]);
      choose(result);
    } catch (error) { note.textContent = error.message; }
    finally {
      upload.disabled = false;
      imageUploads--;
      if (!imageUploads && pendingScreen) showScreen();
    }
  };
  if (Object.hasOwn(pageAppearance[target.key] || {}, property)) {
    mediaButton(actions, 'Restaurar imagem original ou herdar', () => {
      editStyle(property, null, false);
      renderStyleTab();
    });
  }
  if (!image) return;
  const sample = make('img', '', parent);
  sample.className = 'media-editor-sample';
  sample.alt = 'Prévia da imagem';
  const urlPromise = privateImage(image.image_id, 'display').then(blob => {
    if (!sample.isConnected) return null;
    const url = URL.createObjectURL(blob);
    const observer = new MutationObserver(() => {
      if (!sample.isConnected) { URL.revokeObjectURL(url); observer.disconnect(); }
    });
    observer.observe(parent, { childList: true, subtree: true });
    paintMediaImage(sample, current, url);
    return url;
  }).catch(error => { note.textContent = error.message; return null; });
  const edit = (key, value) => {
    current = { ...current, [key]: value };
    editStyle(property, current, true, 'media.' + key);
    urlPromise.then(url => { if (url && sample.isConnected) paintMediaImage(sample, current, url); });
    note.textContent = 'Personalização deste rascunho';
  };
  if (favicon) return;
  function select(key, name, options, fallback) {
    const control = make('select', '', make('label', name, parent));
    for (const [value, label] of options) make('option', label, control).value = value;
    control.value = current[key] ?? fallback;
    control.onchange = () => edit(key, control.value);
  }
  function number(key, name, fallback, type = 'number') {
    const field = make('input', '', make('label', name, parent));
    field.type = type;
    [field.min, field.max] = mediaNumbers[key];
    field.value = current[key] ?? fallback;
    field.oninput = () => {
      if (field.value !== '' && field.validity.valid) edit(key, Number(field.value));
      else if (!field.value && ['width', 'height', 'max_width'].includes(key)) edit(key, null);
    };
    return field;
  }
  function toggle(key, name) {
    const input = make('input', '', make('label', name, parent));
    input.type = 'checkbox';
    input.checked = Boolean(current[key]);
    input.onchange = () => edit(key, input.checked);
    return input;
  }
  if (!logo) select('fit', 'Preenchimento', [['cover', 'Preencher'], ['contain', 'Encaixar'], ['original', 'Dimensão original']], 'cover');
  number('x', 'Ponto focal horizontal (%)', 50, 'range');
  number('y', 'Ponto focal vertical (%)', 50, 'range');
  number('opacity', 'Opacidade (%)', 100, 'range');
  if (background) {
    select('repeat', 'Repetição', [['no-repeat', 'Sem repetição'], ['repeat', 'Repetir'],
      ['repeat-x', 'Horizontal'], ['repeat-y', 'Vertical']], 'no-repeat');
    number('overlay_opacity', 'Opacidade da sobreposição (%)', 35, 'range');
    make('p', 'Escolha a cor ou o gradiente da sobreposição na opção Fundo. Confira a leitura do texto sobre a imagem.', parent);
    return;
  }
  select('ratio', 'Proporção', [
    ['original', 'Original'], ['free', 'Livre'], ['1/1', 'Quadrada'], ['4/3', '4:3'], ['16/9', '16:9'], ['3/4', 'Vertical'],
  ], 'original');
  number('width', 'Largura (px)', '');
  number('height', 'Altura na proporção livre (px)', '');
  number('max_width', 'Largura máxima (px)', '');
  number('radius', 'Arredondamento (px)', 0);
  number('brightness', 'Brilho (%)', 100, 'range');
  number('contrast', 'Contraste (%)', 100, 'range');
  number('saturation', 'Saturação (%)', 100, 'range');
  toggle('border', 'Borda');
  toggle('shadow', 'Sombra');
  if (!logo && !illustration) {
    const alt = make('input', '', make('label', 'Texto alternativo', parent));
    alt.maxLength = 350;
    alt.value = current.alt || '';
    alt.oninput = () => edit('alt', alt.value);
    const decorative = toggle('decorative', 'Imagem decorativa');
    alt.disabled = decorative.checked;
    decorative.addEventListener('change', () => { alt.disabled = decorative.checked; });
    const caption = make('input', '', make('label', 'Legenda', parent));
    caption.maxLength = 350;
    caption.value = current.caption || '';
    caption.oninput = () => edit('caption', caption.value);
  }
  addCropControls(parent, current.crop, urlPromise, crop => edit('crop', crop));
}

function addCropControls(parent, initial, urlPromise, change) {
  const details = make('details', '', parent);
  make('summary', 'Recorte visual', details);
  const stage = make('div', '', details);
  stage.className = 'media-crop';
  const original = make('img', '', stage);
  original.alt = '';
  urlPromise.then(url => { if (url) original.src = url; });
  const outline = make('div', '', stage);
  let crop = initial || { x: 0, y: 0, width: 100, height: 100 };
  const inputs = {};
  const refresh = () => {
    for (const [name, value] of Object.entries(crop)) inputs[name].value = value;
    inputs.x.max = 100 - crop.width;
    inputs.y.max = 100 - crop.height;
    inputs.width.max = 100 - crop.x;
    inputs.height.max = 100 - crop.y;
    Object.assign(outline.style, {
      left: crop.x + '%', top: crop.y + '%', width: crop.width + '%', height: crop.height + '%',
    });
  };
  for (const [key, label] of [['x', 'Esquerda'], ['y', 'Topo'], ['width', 'Largura do recorte'], ['height', 'Altura do recorte']]) {
    const field = make('input', '', make('label', label + ' (%)', details));
    field.type = 'range';
    field.min = ['x', 'y'].includes(key) ? '0' : '10';
    field.oninput = () => { crop = { ...crop, [key]: Number(field.value) }; refresh(); change(crop); };
    inputs[key] = field;
  }
  const presets = make('select', '', make('label', 'Proporção da área recortada', details));
  for (const [key, label] of [['', 'Livre'], ['1', 'Quadrada'], ['1.33333', '4:3'], ['1.77778', '16:9'], ['0.75', 'Vertical']]) {
    make('option', label, presets).value = key;
  }
  presets.onchange = () => {
    if (!presets.value || !original.naturalWidth) return;
    const ratio = Number(presets.value) * original.naturalHeight / original.naturalWidth;
    const width = Math.max(10, Math.min(100, Math.round(100 * ratio)));
    const height = Math.max(10, Math.min(100, Math.round(100 / ratio)));
    crop = { x: Math.floor((100 - width) / 2), y: Math.floor((100 - height) / 2), width, height };
    refresh();
    change(crop);
  };
  let drag;
  outline.onpointerdown = event => {
    outline.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, crop: { ...crop } };
  };
  outline.onpointermove = event => {
    if (!drag || !outline.hasPointerCapture(event.pointerId)) return;
    const rect = stage.getBoundingClientRect();
    crop = {
      ...drag.crop,
      x: Math.max(0, Math.min(100 - crop.width, Math.round(drag.crop.x + (event.clientX - drag.x) / rect.width * 100))),
      y: Math.max(0, Math.min(100 - crop.height, Math.round(drag.crop.y + (event.clientY - drag.y) / rect.height * 100))),
    };
    refresh();
    change(crop);
  };
  outline.onlostpointercapture = () => { drag = null; };
  mediaButton(details, 'Restaurar recorte', () => {
    crop = { x: 0, y: 0, width: 100, height: 100 };
    presets.value = '';
    refresh();
    change(null);
  });
  refresh();
}
