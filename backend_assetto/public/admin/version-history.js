const historyPanel = document.querySelector('#version-history');
const historyContent = document.querySelector('#history-content');
const historyDialog = document.querySelector('#publish-review');
const categoryNames = {
  title: 'Título', blocks: 'Blocos e imagens', layout_text: 'Textos legados',
  semantic_content: 'Conteúdo semântico e links', visual_content: 'Conteúdo e links',
  appearance: 'Aparência, ícones e mídia', structure: 'Estrutura e visibilidade',
  fields: 'Conteúdo do artigo', show_in_menu: 'Exibição no menu',
};
const operationNames = {
  publish: 'Publicação', restore: 'Restauração', baseline: 'Versão anterior',
  discard: 'Descarte de rascunho', 'draft-backup': 'Rascunho anterior',
  withdraw: 'Retirada do ar', delete: 'Exclusão',
};

function historyScope() {
  const [route, id] = location.hash.slice(1).split('/');
  if (route === 'site.canais') return 'settings:commercial';
  if (route === 'site.midia') return 'media-deletions';
  if (['blog', 'cases'].includes(route) && /^[a-f0-9]{32}$/.test(id || '')) return 'article:' + route + ':' + id;
  return editor.elements.slug.value.trim();
}

function historyValue(value) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (Array.isArray(value)) return value.map(historyValue).join(' → ') || '—';
  return typeof value === 'object' ? Object.entries(value).map(([key, item]) =>
    key + ' · ' + historyValue(item)).join('; ') : String(value);
}

function renderChanges(parent, changes) {
  if (!changes.length) { make('p', 'Sem diferenças registradas.', parent); return; }
  const list = make('ul', '', parent);
  for (const { field, before, after } of changes) {
    const item = make('li', '', list);
    const [category, ...rest] = field.split('.');
    make('strong', (categoryNames[category] || category.replaceAll('_', ' ')) +
      (rest.length ? ' · ' + rest.join(' › ') : ''), item);
    make('p', 'Antes · ' + historyValue(before), item);
    make('p', 'Depois · ' + historyValue(after), item);
  }
}

async function reviewPublication(scope, next) {
  const data = await adminRequest('cms/admin/history/' + encodeURIComponent(scope));
  const area = historyDialog.querySelector('#publication-changes');
  area.replaceChildren();
  const changes = next ? Object.entries(next).filter(([key, value]) =>
    JSON.stringify(data.draft?.[key]) !== JSON.stringify(value))
    .map(([field, after]) => ({ field,
      before: ['form_recipient', 'booking_recipient'].includes(field) ? '•••' : data.draft?.[field], after })) : [];
  renderChanges(area, [...data.changes, ...changes]);
  return new Promise(resolve => {
    historyDialog.addEventListener('close', () => resolve(historyDialog.returnValue === 'publish'), { once: true });
    historyDialog.returnValue = '';
    historyDialog.showModal();
  });
}

let historicalPage = null;
async function loadHistory() {
  const scope = historyScope();
  historyContent.replaceChildren();
  if (!scope) { make('p', 'Salve a página para consultar o histórico.', historyContent); return; }
  try {
    const data = await adminRequest('cms/admin/history/' + encodeURIComponent(scope));
    if (scope !== historyScope()) return;
    if (data.state.saved_at) make('p', 'Último salvamento · ' + new Date(data.state.saved_at).toLocaleString('pt-BR'), historyContent);
    if (data.state.published_at) make('p', 'Última publicação · ' + new Date(data.state.published_at).toLocaleString('pt-BR'), historyContent);
    if (data.state.pending) make('p', 'Alterações pendentes de publicação.', historyContent);
    if (!data.versions.length) make('p', 'Ainda não há versões registradas.', historyContent);
    const auditOnly = scope === 'media-deletions';
    const page = !auditOnly && !scope.includes(':');
    const storageKey = scope === 'settings:commercial' ? 'channels' :
      scope.startsWith('article:') ? scope.slice(8) : 'page:' + editor.dataset.route;
    const local = readLocal(storageKey);
    if (local) {
      mediaButton(historyContent, 'Exportar cópia local', () => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(local, null, 2)], { type: 'application/json' }));
        const download = document.createElement('a');
        download.href = url;
        download.download = 'assetto-rascunho-local.json';
        download.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
      mediaButton(historyContent, 'Descartar cópia local e carregar servidor', async () => {
        if (!confirm('Descartar apenas a cópia local e abrir a edição salva no servidor?')) return;
        if (page) await pageSave?.cancel();
        try { localStorage.removeItem(storagePrefix + storageKey); } catch {}
        location.reload();
      });
    }
    async function restore(action) {
      if (!confirm(action === 'discard' ? 'Substituir o rascunho salvo pela última publicação?' :
        'Restaurar esta versão como novo rascunho?')) return;
      try {
        if (page && !await pageSave?.flush()) throw new Error('Sincronize ou exporte a cópia local antes da restauração.');
        const result = await adminRequest('cms/admin/history/' + encodeURIComponent(scope) + '/' + action, 'POST',
          undefined, 'application/json', { 'X-CMS-Revision': page ? entries[scope]?.state?.revision || 'new' : data.state.revision });
        try { localStorage.removeItem(storagePrefix + storageKey); } catch {}
        historicalPage = null;
        if (!page) { location.reload(); return; }
        entries[scope] = result;
        showScreen();
        historyPanel.open = true;
        await loadHistory();
      } catch (error) { make('p', error.message, historyContent); }
    }
    if (data.state.pending && data.state.has_published) {
      mediaButton(historyContent, 'Descartar rascunho salvo', () => restore('discard'));
    }
    for (const version of data.versions) {
      const details = make('details', '', historyContent);
      const date = new Date(version.at).toLocaleString('pt-BR');
      make('summary', (operationNames[version.operation] || version.operation) + ' · ' + date, details);
      make('p', scope + ' · ' + (version.actor || 'Responsável indisponível') + ' · ' + version.id.slice(0, 8), details);
      if (scope.startsWith('article:')) mediaButton(details, 'Visualizar esta versão', () => {
        previewArticle(scope.split(':')[1], version.snapshot.fields || {}, true);
      });
      if (page || scope === 'settings:commercial') mediaButton(details, 'Visualizar esta versão', () => {
        historicalPage = { route: page ? scope : 'site.canais', snapshot: version.snapshot };
        setVisualInteraction(false);
        previewVersion.value = 'draft';
        refreshPreview();
      });
      if (!auditOnly) mediaButton(details, 'Restaurar como rascunho', () => restore(version.id));
      const diff = make('details', '', details);
      make('summary', 'Comparar com o rascunho atual', diff);
      renderChanges(diff, version.changes);
    }
    if (historicalPage) mediaButton(historyContent, 'Voltar à prévia atual', () => {
      historicalPage = null;
      refreshPreview();
    });
  } catch (error) { make('p', error.message, historyContent); }
}

historyPanel.addEventListener('toggle', () => { if (historyPanel.open) loadHistory(); });
document.querySelector('#history-refresh').onclick = loadHistory;
