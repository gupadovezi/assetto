const appearanceTabs = document.querySelector('#appearance-tabs');
const appearanceFields = document.querySelector('#appearance-fields');
const identityControls = document.querySelector('#identity-controls');
let inspectorTarget;
let inspectorTab;
let identityGroup = 'logo';
const identityBrandTargets = [
  ['logo', 'Marca compartilhada'], ['logo-header', 'Logo do cabeçalho'],
  ['logo-footer', 'Logo do rodapé'], ['logo-admin', 'Logo do painel'],
  ['logo-login', 'Logo da tela de login'], ['favicon', 'Favicon'],
  ['share-image', 'Imagem de compartilhamento social'],
];
let inspectorHasContent = false;
let pendingStyles = new Map();
let styleFrame = 0;

const appearanceLabels = {
  media: 'Imagem',
  color: 'Cor do texto', background: 'Fundo', border_color: 'Cor da borda',
  hover_background: 'Fundo ao passar o cursor', glow: 'Brilho', accent: 'Destaque',
  title_color: 'Cor do título', description_color: 'Cor do texto secundário',
  primary: 'Cor primária', secondary: 'Cor secundária', surface: 'Cor de superfície',
  institutional_gradient: 'Gradiente institucional', font: 'Família tipográfica',
  font_size: 'Tamanho da fonte (px)', weight: 'Peso', align: 'Alinhamento', line_height: 'Altura de linha',
  tracking: 'Espaçamento entre letras (px)', font_style: 'Estilo', decoration: 'Decoração',
  padding: 'Espaçamento interno (px)', margin: 'Espaçamento externo vertical (px)',
  gap: 'Distância entre elementos (px)', radius: 'Arredondamento (px)', border_width: 'Espessura da borda (px)',
  max_width: 'Largura máxima (px)', min_height: 'Altura mínima (px)', shadow: 'Sombra',
  icon: 'Símbolo', icon_color: 'Cor do ícone', icon_size: 'Tamanho do ícone (px)',
  icon_stroke: 'Espessura do ícone', icon_opacity: 'Opacidade do ícone',
  motion: 'Movimento', speed: 'Duração relativa', intensity: 'Intensidade',
};
const numericControls = {
  font_size: [12, 88, 1, 20], line_height: [1, 2.5, .05, 1.5], tracking: [-2, 8, .1, 0],
  padding: [0, 96, 1, 24], margin: [0, 96, 1, 10], gap: [0, 96, 1, 12],
  radius: [0, 96, 1, 12], border_width: [0, 8, 1, 1], max_width: [240, 1600, 10, 1200],
  min_height: [0, 480, 10, 0], icon_size: [12, 64, 1, 24], icon_stroke: [.5, 4, .1, 2],
  icon_opacity: [0, 1, .01, 1], speed: [.5, 3, .05, 1], intensity: [0, 1, .01, 1],
};
const selectControls = {
  font: Object.keys(appearanceFonts).map(font => [font, font]),
  weight: [400, 500, 600, 700, 800].map(weight => [weight, weight]),
  align: [['start', 'Início'], ['center', 'Centro'], ['end', 'Fim']],
  font_style: [['normal', 'Normal'], ['italic', 'Itálico']],
  decoration: [['none', 'Sem decoração'], ['underline', 'Sublinhado'], ['line-through', 'Tachado']],
  shadow: [['none', 'Sem sombra'], ['soft', 'Suave'], ['raised', 'Elevada']],
  motion: [['on', 'Ativo'], ['off', 'Desativado']],
};
const layoutProperties = new Set([
  'padding', 'margin', 'gap', 'radius', 'border_width', 'border_color', 'max_width', 'min_height', 'shadow', 'align',
]);
const motionProperties = new Set(['motion', 'speed', 'intensity', 'glow']);
const identityDefaults = {
  background: '#07091aff', surface: '#14152eff', primary: '#a5b6ffff',
  secondary: '#7c3aedff', accent: '#22d3eeff', color: '#f3f3ffff',
  description_color: '#b9bfd9ff', border_color: '#292d4bff',
};

function clearAppearanceInspector() {
  inspectorTarget = null;
  inspectorTab = null;
  inspectorHasContent = false;
  appearanceTabs.replaceChildren();
  appearanceFields.replaceChildren();
  identityControls.replaceChildren();
}

function sendStyle(key, style) {
  pendingStyles.set(key, { style, port: previewPort });
  if (!styleFrame) styleFrame = requestAnimationFrame(() => {
    styleFrame = 0;
    for (const [target, update] of pendingStyles) {
      if (update.port && update.port === previewPort) {
        sendMediaAppearance(target, update.style, update.port);
      }
    }
    pendingStyles.clear();
  });
}

function writeStyle(key, style) {
  if (!validAppearanceStyle(style)) return;
  setContextAppearance(key, style);
  sendStyle(key, style);
  if (previewStatus.textContent !== 'Rascunho · edição em tempo real.') {
    previewStatus.textContent = 'Rascunho · edição em tempo real.';
  }
}

function editStyle(property, value, coalesce = true, group = property) {
  const target = inspectorTarget;
  if (!target || !pageSave) return;
  const before = pageAppearance[target.key] || {};
  const after = { ...before };
  if (property === null) {
    for (const key of Object.keys(after)) delete after[key];
  } else if (value === null) delete after[property];
  else after[property] = value;
  if (!validAppearanceStyle(after) || JSON.stringify(before) === JSON.stringify(after)) return;
  const history = visualHistory();
  const last = history.undo.at(-1);
  const now = performance.now();
  if (coalesce && last?.style && last.coalesce && last.key === target.key &&
      last.group === group && now - last.at < 650) {
    last.after = after;
    last.at = now;
  } else {
    history.undo.push({ key: target.key, style: true, coalesce, group, before, after, at: now });
    if (history.undo.length > 100) history.undo.shift();
  }
  history.redo.length = 0;
  writeStyle(target.key, after);
  updateVisualHistoryControls();
  updateContrast();
}

function restoreTheme(values) {
  pageAppearance = values;
  for (const key of ['body', 'heading', 'button', 'card', 'logo', 'logo-header', 'logo-footer',
    'favicon', 'logo-admin', 'logo-login']) sendStyle(key, values[key] || {});
  stagePage(true);
}

function resetAllIdentity() {
  const history = visualHistory();
  history.undo.push({ theme: true, before: pageAppearance, after: {} });
  history.redo.length = 0;
  restoreTheme({});
  updateVisualHistoryControls();
  renderStyleTab();
}

function acceptAppearanceSelection(target, hasContent) {
  if (visualScope === 'site.identidade') return;
  inspectorTarget = target && typeof target.key === 'string' && target.key.length <= 150 &&
    Object.hasOwn(contentSchema?.appearance?.properties || {}, target.role) ? target : null;
  inspectorHasContent = hasContent;
  inspectorTab = hasContent ? 'content' : 'appearance';
  renderInspectorTabs();
}

function renderIdentityBrandTools() {
  const targets = document.querySelector('#identity-brand-targets');
  targets.replaceChildren();
  for (const [key, label] of identityBrandTargets) {
    const button = mediaButton(targets, label, () => {
      identityGroup = key;
      if (visualEdit.disabled) return;
      if (inVisualEdit) openIdentityInspector();
      else visualEdit.click();
      visualPanel.open = true;
      identityControls.querySelector('select')?.focus();
    });
    button.disabled = visualEdit.disabled;
    button.setAttribute('aria-pressed', String(key === identityGroup));
  }
}

function openIdentityInspector() {
  identityControls.replaceChildren();
  const select = make('select', '', make('label', 'Destino da marca ou estilo global', identityControls));
  for (const [value, label] of [...identityBrandTargets, ['body', 'Site e paleta'],
    ['heading', 'Títulos'], ['button', 'Botões'], ['card', 'Cards']]) {
    make('option', label, select).value = value;
  }
  const reset = make('button', 'Restaurar estilos globais originais', identityControls);
  reset.type = 'button';
  reset.className = 'secondary';
  reset.onclick = () => {
    if (reset.dataset.confirm) {
      delete reset.dataset.confirm;
      reset.textContent = 'Restaurar estilos globais originais';
      resetAllIdentity();
    } else {
      reset.dataset.confirm = 'true';
      reset.textContent = 'Confirmar restauração global do rascunho';
    }
  };
  const show = () => {
    identityGroup = select.value;
    renderIdentityBrandTools();
    const brandVariant = identityGroup.startsWith('logo-') || identityGroup === 'favicon';
    inspectorTarget = {
      key: identityGroup, role: identityGroup.startsWith('logo') || identityGroup === 'favicon'
        ? 'image' : identityGroup, defaults: identityDefaults,
      inherited: brandVariant && pageAppearance.logo?.media
        ? { media: pageAppearance.logo.media } : {},
      icon: ['card', 'button'].includes(identityGroup), motion: identityGroup === 'card',
    };
    visualNote.textContent = 'Escopo global · elementos que herdam estes padrões.';
    inspectorTab = 'appearance';
    renderInspectorTabs();
  };
  select.value = identityGroup;
  select.onchange = show;
  show();
}

function listedStyles() {
  if (!inspectorTarget) return {};
  const declared = contentSchema.appearance.properties[inspectorTarget.role] || [];
  const tabs = {};
  for (const property of declared) {
    if (!Object.hasOwn(appearanceLabels, property)) continue;
    if (property === 'gap' && inspectorTarget.gap === false) continue;
    const group = property === 'media' ? 'media' : property.startsWith('icon') ? 'icons' : motionProperties.has(property) ? 'motion'
      : layoutProperties.has(property) ? 'layout' : 'appearance';
    if (group === 'icons' && !inspectorTarget.icon || group === 'motion' && !inspectorTarget.motion) continue;
    (tabs[group] ||= []).push(property);
  }
  return tabs;
}

function renderInspectorTabs() {
  const tabs = listedStyles();
  appearanceTabs.replaceChildren();
  if (inspectorHasContent) tabs.content = [];
  if (!Object.hasOwn(tabs, inspectorTab)) inspectorTab = Object.keys(tabs)[0];
  const names = { content: 'Conteúdo', media: 'Imagem', appearance: 'Aparência', icons: 'Ícones', layout: 'Layout', motion: 'Animações' };
  for (const key of Object.keys(names).filter(key => Object.hasOwn(tabs, key))) {
    const button = make('button', names[key], appearanceTabs);
    button.type = 'button';
    button.className = 'secondary';
    button.setAttribute('aria-pressed', String(inspectorTab === key));
    button.onclick = () => {
      inspectorTab = key;
      renderInspectorTabs();
      appearanceTabs.querySelector('[aria-pressed="true"]')?.focus();
    };
  }
  renderStyleTab();
}

function currentStyle(property) {
  const target = inspectorTarget;
  const style = pageAppearance[target.key] || {};
  if (Object.hasOwn(style, property)) return [style[property], 'Personalização'];
  if (Object.hasOwn(target.inherited || {}, property)) return [target.inherited[property], 'Padrão global'];
  return [target.defaults?.[property], 'Estilo original'];
}

function renderStyleTab() {
  visualFields.hidden = inspectorTab !== 'content';
  appearanceFields.replaceChildren();
  if (visualScope === 'site.identidade' && identityGroup === 'share-image') {
    renderShareImage(make('div', '', appearanceFields), visualScope);
    return;
  }
  if (!inspectorTarget || inspectorTab === 'content') return;
  if (inspectorTab === 'media') { renderMediaInspector(appearanceFields, inspectorTarget); return; }
  const properties = listedStyles()[inspectorTab] || [];
  if (!properties.length) return;
  if (inspectorTab === 'appearance') make('p', '', appearanceFields).id = 'appearance-contrast';
  for (const property of properties) {
    const row = make('div', '', appearanceFields);
    row.className = 'appearance-property';
    const [value, origin] = currentStyle(property);
    const label = appearanceLabels[property];
    const source = make('small', origin, row);
    const change = value => {
      editStyle(property, value);
      source.textContent = 'Personalização';
      reset.disabled = false;
    };
    if (property === 'icon') renderIconSearch(row, value, change);
    else if (Object.hasOwn(numericControls, property)) {
      const field = make('input', '', make('label', label, row));
      const [min, max, step, fallback] = numericControls[property];
      field.type = 'number';
      field.min = min;
      field.max = max;
      field.step = step;
      field.value = numericStyle(value, min, max) ? value : fallback;
      field.oninput = () => {
        if (field.value !== '' && field.validity.valid) change(Number(field.value));
      };
    } else if (Object.hasOwn(selectControls, property)) {
      const select = make('select', '', make('label', label, row));
      make('option', 'Herdar ou usar original', select).value = '';
      for (const [key, text] of selectControls[property]) {
        const option = make('option', String(text), select);
        option.value = key;
        if (property === 'font') option.style.fontFamily = appearanceFonts[key];
      }
      select.value = value ?? '';
      select.onchange = () => {
        if (select.value === '') { editStyle(property, null, false); renderStyleTab(); }
        else change(property === 'weight' ? Number(select.value) : select.value);
      };
    } else renderFill(row, property, label, value, change);
    const reset = make('button', 'Herdar padrão', row);
    reset.type = 'button';
    reset.className = 'secondary';
    reset.disabled = origin !== 'Personalização';
    reset.onclick = () => { editStyle(property, null, false); renderStyleTab(); };
  }
  const remove = make('button', 'Restaurar este elemento', appearanceFields);
  remove.type = 'button';
  remove.className = 'secondary';
  remove.onclick = () => {
    if (remove.dataset.confirm) { editStyle(null, null, false); renderStyleTab(); }
    else {
      remove.dataset.confirm = 'true';
      remove.textContent = 'Confirmar restauração no rascunho';
    }
  };
  updateContrast();
}

function renderFill(row, property, label, value, change) {
  const details = make('details', '', row);
  const summary = make('summary', label, details);
  if (cssBackground(value) || parseColor(value)) {
    const chip = make('span', '', summary);
    chip.className = 'appearance-chip';
    chip.style.background = cssBackground(value) || parseColor(value);
  }
  details.addEventListener('toggle', () => {
    if (!details.open || details.children.length > 1) return;
    const controls = make('div', '', details);
    const send = color => {
      let chip = summary.querySelector('.appearance-chip');
      if (!chip) {
        chip = make('span', '', summary);
        chip.className = 'appearance-chip';
      }
      chip.style.background = cssBackground(color);
      change(color);
    };
    if (property === 'institutional_gradient') {
      gradientPicker(controls, value, send);
    } else if (property === 'background') {
      const type = make('select', '', make('label', 'Preenchimento', controls));
      make('option', 'Cor sólida', type).value = 'solid';
      make('option', 'Gradiente', type).value = 'gradient';
      type.value = value && typeof value === 'object' ? 'gradient' : 'solid';
      const body = make('div', '', controls);
      const show = () => {
        body.replaceChildren();
        if (type.value === 'gradient') gradientPicker(body, currentStyle(property)[0], send);
        else colorPicker(body, parseColor(currentStyle(property)[0]) || '#14152eff', send);
      };
      type.onchange = () => {
        if (type.value === 'gradient') {
          send({ kind: 'linear', angle: 135, stops: [
            { color: parseColor(currentStyle(property)[0]) || '#a5b6ffff', position: 0 },
            { color: '#22d3eeff', position: 100 },
          ] });
        } else send('#14152eff');
        show();
      };
      show();
    } else colorPicker(controls, value || '#a5b6ffff', send);
  });
}

function renderIconSearch(row, current, change) {
  const search = make('input', '', make('label', 'Pesquisar ícones', row));
  search.type = 'search';
  const category = make('select', '', make('label', 'Categoria', row));
  make('option', 'Todas', category).value = '';
  const names = Object.entries(appearanceIcons);
  for (const group of new Set(names.map(([, [group]]) => group))) make('option', group, category).value = group;
  const grid = make('div', '', row);
  grid.className = 'appearance-icons';
  const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const render = () => {
    grid.replaceChildren();
    const term = normalize(search.value.trim());
    for (const [name, [group, label]] of names) {
      if (category.value && category.value !== group || !normalize(name + ' ' + label).includes(term)) continue;
      const button = make('button', label, grid);
      button.type = 'button';
      button.className = 'secondary';
      button.setAttribute('aria-pressed', String(name === current));
      button.prepend(iconGraphic(name));
      button.onclick = () => {
        current = name;
        change(name);
        for (const sibling of grid.querySelectorAll('button')) sibling.setAttribute('aria-pressed', String(sibling === button));
      };
    }
    if (!grid.childElementCount) make('p', 'Nenhum ícone encontrado.', grid);
  };
  search.oninput = category.onchange = render;
  render();
}

function updateContrast() {
  const note = document.querySelector('#appearance-contrast');
  if (!note || !inspectorTarget) return;
  const foreground = parseColor(currentStyle('color')[0]);
  const background = parseColor(currentStyle('background')[0]);
  if (!foreground || !background || !foreground.endsWith('ff') || !background.endsWith('ff')) {
    note.textContent = '';
    return;
  }
  const luminosity = color => color.slice(1, 7).match(/../g)
    .map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const [a, b] = [luminosity(foreground), luminosity(background)].sort((x, y) => y - x);
  const ratio = (a + .05) / (b + .05);
  note.textContent = ratio < 4.5 ? 'Contraste baixo para texto comum (' + ratio.toFixed(2) + ':1).' : '';
}
