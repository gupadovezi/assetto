const visualView = document.querySelector('#visual-view');
const visualEdit = document.querySelector('#visual-edit');
const visualPanel = document.querySelector('#visual-properties');
const visualFields = document.querySelector('#visual-fields');
const visualNote = document.querySelector('#visual-selection-note');
const visualDraftStatus = document.querySelector('#visual-draft-status');
const visualSectionLink = document.querySelector('#visual-section-link');
const visualChannelLink = document.querySelector('#visual-channel-link');
const undoVisual = document.querySelector('#visual-undo');
const redoVisual = document.querySelector('#visual-redo');
let inVisualEdit = false;
let visualScope;
let selectionFields = new Map();
const histories = new Map();
const pendingVisual = new Map();
let visualUpdateQueued = false;

function visualHistory() {
  if (!histories.has(visualScope)) histories.set(visualScope, { undo: [], redo: [] });
  return histories.get(visualScope);
}

function updateVisualHistoryControls() {
  undoVisual.disabled = !visualHistory().undo.length;
  redoVisual.disabled = !visualHistory().redo.length;
}

function visualDefinition(key) {
  if (key === 'managed.title' && editor.dataset.route === visualScope && !editor.hidden) {
    return { type: 'text', maxLength: 180, label: 'Título da página' };
  }
  if (editor.dataset.route === visualScope && !editor.hidden && contextualBlock(key)) {
    return key.endsWith('.heading') ? { type: 'text', maxLength: 180, label: 'Título do bloco' }
      : { type: 'textarea', maxLength: 10000, label: 'Texto do bloco' };
  }
  if (visualScope === contentSchema?.page) {
    const native = contentSchema.fields.find(field => field.key === key);
    if (native) return native;
  }
  const fields = contentSchema?.visual?.[visualScope];
  return fields && Object.hasOwn(fields, key) ? fields[key] : null;
}

function validVisualInput(definition, value) {
  return Boolean(definition) && typeof value === 'string' && value.length <= definition.maxLength &&
    (definition.type !== 'url' || (safeCmsDestination(value) && !isCommercialDestination(value)));
}

function visualLabel(key, definition) {
  const part = key.split('.').at(-1);
  return definition.label || ({
    title: 'Título', headline: 'Título', accent: 'Trecho em destaque', description: 'Descrição',
    intro: 'Introdução', href: 'Destino do link', eyebrow: 'Sobretítulo', label: 'Rótulo',
    link: 'Texto do link', legal: 'Direitos reservados', contact: 'Chamada de contato',
  })[part] || 'Texto';
}

function clearVisualSelection() {
  visualFields.replaceChildren();
  clearAppearanceInspector();
  selectionFields = new Map();
  visualNote.textContent = 'Selecione um elemento na página.';
  visualSectionLink.hidden = true;
  visualChannelLink.hidden = true;
}

function enterPreviewPage(route) {
  visualScope = route;
  clearVisualSelection();
  visualEdit.disabled = !pageSave || !contentSchema;
  if (visualEdit.disabled) setVisualInteraction(false);
  else if (inVisualEdit && route === 'site.identidade') openIdentityInspector();
  updateVisualHistoryControls();
}

function setVisualInteraction(enabled) {
  inVisualEdit = Boolean(enabled && !visualEdit.disabled);
  visualView.setAttribute('aria-pressed', String(!inVisualEdit));
  visualEdit.setAttribute('aria-pressed', String(inVisualEdit));
  visualPanel.hidden = !inVisualEdit;
  if (!inVisualEdit) clearVisualSelection();
  else if (visualScope === 'site.identidade') openIdentityInspector();
  previewPort?.postMessage({ type: 'visual-mode', enabled: inVisualEdit });
}

function writeVisualValue(key, value) {
  if (!pageSave || !validVisualInput(visualDefinition(key), value)) return;
  setContextValue(key, value);
  const editingStatus = 'Rascunho · edição em tempo real.';
  if (previewStatus.textContent !== editingStatus) previewStatus.textContent = editingStatus;
  const property = selectionFields.get(key);
  if (property) {
    property.value = value;
    if (property.input.value !== value) property.input.value = value;
  }
  if (previewPort) pendingVisual.set(key, { value, port: previewPort });
  if (!visualUpdateQueued) {
    visualUpdateQueued = true;
    requestAnimationFrame(() => {
      visualUpdateQueued = false;
      for (const [id, update] of pendingVisual) {
        if (update.port === previewPort) previewPort.postMessage({ type: 'visual-value', key: id, value: update.value });
      }
      pendingVisual.clear();
    });
  }
}

function replaceVisualValue(field, value, typing) {
  if (field.value === value || !validVisualInput(field.definition, value)) return;
  const history = visualHistory();
  const last = history.undo.at(-1);
  const now = performance.now();
  if (typing && last?.typing && last.key === field.key && now - last.at < 650) {
    last.after = value;
    last.at = now;
  } else {
    history.undo.push({ key: field.key, before: field.value, after: value, typing, at: now });
    if (history.undo.length > 100) history.undo.shift();
  }
  history.redo.length = 0;
  writeVisualValue(field.key, value);
  updateVisualHistoryControls();
}

function moveVisualHistory(from, to, value) {
  const history = visualHistory();
  const entry = history[from].pop();
  if (!entry) return;
  history[to].push({ ...entry, typing: false });
  if (entry.structure) {
    applyEditorStructure(entry[value], visualScope, originalLayouts[visualScope] || []);
  } else if (entry.theme) {
    restoreTheme(entry[value]);
    renderStyleTab();
  } else if (entry.style) {
    writeStyle(entry.key, entry[value]);
    renderStyleTab();
  } else writeVisualValue(entry.key, entry[value]);
  updateVisualHistoryControls();
}

function acceptVisualSelection(message) {
  if (!inVisualEdit || !Array.isArray(message.fields) || message.fields.length > 12 ||
      typeof message.centralized !== 'boolean' || typeof message.tag !== 'string') return;
  if (visualScope === 'site.identidade') return;
  clearVisualSelection();
  visualPanel.open = true;
  const kind = /^h[1-6]$/.test(message.tag) ? 'Título'
    : message.tag === 'a' || message.tag === 'button' ? 'Link ou botão' : 'Texto';
  const section = [...document.querySelectorAll('[data-preview-key]')]
    .find(button => button.dataset.previewKey === message.section);
  if (section) {
    previewSelections.set(visualScope, section.dataset.previewKey);
    for (const button of document.querySelectorAll('[data-preview-key]')) {
      button.setAttribute('aria-pressed', String(section === button));
    }
    visualSectionLink.hidden = false;
    visualSectionLink.onclick = () => selectPreviewSection(section.dataset.previewKey);
  }
  visualChannelLink.hidden = !message.centralized;
  for (const field of message.fields) {
    if (typeof field?.key !== 'string') continue;
    const definition = visualDefinition(field.key);
    if (!validVisualInput(definition, field.value) || !validVisualInput(definition, field.fallback) ||
        (message.centralized && definition.type === 'url')) continue;
    const fieldLabel = visualLabel(field.key, definition);
    const label = make('label', fieldLabel, visualFields);
    const input = make(definition.type === 'textarea' ? 'textarea' : 'input', '', label);
    input.value = field.value;
    input.maxLength = definition.maxLength;
    if (input.tagName === 'TEXTAREA') input.rows = 3;
    else if (definition.type === 'url') input.inputMode = 'url';
    const property = { ...field, input, definition };
    selectionFields.set(field.key, property);
    input.addEventListener('input', () => {
      const valid = validVisualInput(definition, input.value);
      input.setCustomValidity(valid ? '' : 'Informe um valor ou destino válido.');
      if (valid) replaceVisualValue(property, input.value, true);
      else visualDraftStatus.textContent = 'Destino inválido. A prévia mantém o último valor válido.';
    });
    if (!field.key.startsWith('managed.')) {
      const restore = make('button', 'Restaurar padrão', visualFields);
      restore.type = 'button';
      restore.className = 'secondary';
      restore.setAttribute('aria-label', 'Restaurar padrão de ' + fieldLabel);
      restore.onclick = () => {
        if (!restore.dataset.confirm) {
          restore.dataset.confirm = 'true';
          restore.textContent = 'Confirmar restauração';
          restore.setAttribute('aria-label', 'Confirmar restauração de ' + fieldLabel);
          return;
        }
        delete restore.dataset.confirm;
        restore.textContent = 'Restaurar padrão';
        restore.setAttribute('aria-label', 'Restaurar padrão de ' + fieldLabel);
        replaceVisualValue(property, field.fallback, false);
      };
    }
  }
  if (selectionFields.size) {
    visualNote.textContent = kind + (section ? ' · ' + section.textContent : '');
    selectionFields.values().next().value.input.focus({ preventScroll: true });
  } else {
    visualNote.textContent = message.centralized ? 'Destino administrado em Canais de atendimento.'
      : message.appearance ? 'Aparência · ' + (section?.textContent || kind)
        : 'Este elemento não possui edição contextual nesta etapa.';
  }
  acceptAppearanceSelection(message.appearance, Boolean(selectionFields.size));
  if (!selectionFields.size && message.appearance) {
    appearanceTabs.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
}

visualView.onclick = () => setVisualInteraction(false);
visualEdit.onclick = () => {
  if (inVisualEdit) return;
  const wasHistorical = Boolean(historicalPage);
  historicalPage = null;
  const needsBlockIds = entries[visualScope]?.draft?.blocks?.some(block => !block.visual_id);
  if (previewVersion.value === 'draft' && !needsBlockIds && !wasHistorical) setVisualInteraction(true);
  else {
    setVisualInteraction(true);
    previewVersion.value = 'draft';
    refreshPreview();
  }
};
undoVisual.onclick = () => moveVisualHistory('undo', 'redo', 'before');
redoVisual.onclick = () => moveVisualHistory('redo', 'undo', 'after');
document.querySelector('#visual-save').onclick = () => pageSave?.flush();
document.querySelector('#visual-publish').onclick = event => publishEditorPage(event.currentTarget);
visualChannelLink.onclick = () => {
  if (previewPanel.classList.contains('preview-expanded')) expandPreview(false);
};
new MutationObserver(() => {
  visualDraftStatus.textContent = pageStatus.textContent;
}).observe(pageStatus, { childList: true, characterData: true, subtree: true });
