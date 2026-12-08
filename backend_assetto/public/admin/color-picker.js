const institutionalPalette = ['#07091aff', '#f3f3ffff', '#b9bfd9ff', '#a5b6ffff', '#22d3eeff', '#7c3aedff'];
const recentColors = [];
const clampColor = (value, max) => Math.max(0, Math.min(max, value));
const colorByte = value => Math.round(clampColor(value, 255)).toString(16).padStart(2, '0');

function parseColor(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3,4}$/.test(text)) {
    const full = [...text.slice(1)].map(part => part + part).join('');
    return '#' + full + (full.length === 6 ? 'ff' : '');
  }
  if (/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(text)) return text + (text.length === 7 ? 'ff' : '');
  const match = /^rgba?\(\s*(.*?)\s*\)$/.exec(text);
  if (!match) return null;
  const parts = match[1].replace(/[,/]/g, ' ').trim().split(/\s+/);
  if (![3, 4].includes(parts.length) || parts.some(part => !/^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(part))) return null;
  const rgb = parts.slice(0, 3).map(part => parseFloat(part) * (part.endsWith('%') ? 2.55 : 1));
  const alpha = parts[3] ? parseFloat(parts[3]) / (parts[3].endsWith('%') ? 100 : 1) : 1;
  if (rgb.some(part => part > 255.000001) || alpha > 1) return null;
  return '#' + [...rgb, alpha * 255].map(colorByte).join('');
}

function hexToHsl(hex) {
  const [r, g, b, a] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const delta = max - min, light = (max + min) / 2;
  const raw = !delta ? 0 : max === r ? (g - b) / delta
    : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [(raw * 60 + 360) % 360, delta ? delta / (1 - Math.abs(2 * light - 1)) * 100 : 0, light * 100, a * 100];
}

function hslToHex(hue, saturation, lightness, alpha) {
  const light = lightness / 100;
  const a = saturation / 100 * Math.min(light, 1 - light);
  const component = n => {
    const k = (n + hue / 30) % 12;
    return (light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return '#' + [component(0), component(8), component(4), alpha * 255 / 100].map(colorByte).join('');
}

function colorPicker(parent, initial, update) {
  let color = parseColor(initial) || '#000000ff';
  let [h, s, l, a] = hexToHsl(color);
  const picker = make('div', '', parent);
  picker.className = 'color-picker';
  const area = make('button', '', picker);
  area.type = 'button';
  area.className = 'color-plane';
  area.setAttribute('aria-label', 'Área de cor. Use setas horizontais para saturação e verticais para luminosidade.');
  const cursor = make('span', '', area);
  const roles = ['Matiz', 'Saturação', 'Luminosidade', 'Transparência'];
  const ranges = roles.map((label, index) => {
    const holder = make('label', label, picker);
    const input = make('input', '', holder);
    input.type = 'range';
    input.min = '0';
    input.max = index === 0 ? '359' : '100';
    if (index === 0) input.className = 'color-hue';
    input.oninput = () => {
      const current = [h, s, l, a];
      current[index] = Number(input.value);
      [h, s, l, a] = current;
      sendColor();
    };
    return input;
  });
  const code = label => {
    const wrapper = make('label', label, picker);
    const input = make('input', '', wrapper);
    input.spellcheck = false;
    input.oninput = () => {
      const value = parseColor(input.value);
      input.setCustomValidity(value ? '' : 'Informe uma cor válida.');
      if (value) {
        [h, s, l, a] = hexToHsl(value);
        sendColor(input, value);
      }
    };
    input.onchange = () => {
      if (input.validity.valid) memorize();
    };
    return input;
  };
  const hex = code('HEX');
  const rgb = code('RGB ou RGBA');
  const swatch = make('output', '', picker);
  swatch.className = 'color-swatch';
  swatch.setAttribute('aria-label', 'Cor selecionada');
  const palette = make('div', '', picker);
  const recent = make('div', '', picker);
  function renderPalette(container, label, values) {
    container.replaceChildren();
    make('small', label, container);
    const list = make('div', '', container);
    list.className = 'color-swatches';
    for (const value of values) {
      const button = make('button', '', list);
      button.type = 'button';
      button.style.backgroundColor = value;
      button.setAttribute('aria-label', value);
      button.onclick = () => {
        [h, s, l, a] = hexToHsl(value);
        sendColor(null, value);
        memorize();
      };
    }
  }
  function memorize() {
    const i = recentColors.indexOf(color);
    if (i >= 0) recentColors.splice(i, 1);
    recentColors.unshift(color);
    recentColors.splice(8);
    renderPalette(recent, 'Recentes', recentColors);
  }
  function redraw(active) {
    area.style.setProperty('--picker-hue', h);
    cursor.style.left = s + '%';
    cursor.style.top = 100 - l + '%';
    [h, s, l, a].forEach((value, index) => { ranges[index].value = String(Math.round(value)); });
    swatch.value = color;
    swatch.style.backgroundColor = color;
    if (active !== hex) hex.value = color;
    if (active !== rgb) {
      const [r, g, b, alpha] = color.slice(1).match(/../g).map(part => parseInt(part, 16));
      rgb.value = 'rgba(' + [r, g, b, Number((alpha / 255).toFixed(3))].join(', ') + ')';
    }
  }
  function sendColor(active, exact) {
    color = exact || hslToHex(h, s, l, a);
    redraw(active);
    update(color);
  }
  function point(event) {
    const rect = area.getBoundingClientRect();
    s = clampColor((event.clientX - rect.left) / rect.width * 100, 100);
    l = 100 - clampColor((event.clientY - rect.top) / rect.height * 100, 100);
    sendColor();
  }
  area.onpointerdown = event => {
    area.setPointerCapture(event.pointerId);
    point(event);
  };
  area.onpointermove = event => { if (area.hasPointerCapture(event.pointerId)) point(event); };
  area.onpointerup = memorize;
  area.onkeydown = event => {
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowLeft') s = clampColor(s - step, 100);
    else if (event.key === 'ArrowRight') s = clampColor(s + step, 100);
    else if (event.key === 'ArrowDown') l = clampColor(l - step, 100);
    else if (event.key === 'ArrowUp') l = clampColor(l + step, 100);
    else return;
    event.preventDefault();
    sendColor();
  };
  for (const slider of ranges) slider.onchange = memorize;
  const theme = typeof pageAppearance !== 'undefined' && visualScope === 'site.identidade' ? pageAppearance.body : null;
  const customPalette = ['primary', 'secondary', 'accent', 'surface', 'color', 'description_color']
    .map(key => cssColor(theme?.[key])).filter(Boolean);
  renderPalette(palette, 'Paleta institucional', [...new Set([...customPalette, ...institutionalPalette])]);
  renderPalette(recent, 'Recentes', recentColors);
  redraw();
}

function gradientPicker(parent, initial, update) {
  const gradient = structuredClone(cssBackground(initial) && typeof initial === 'object' ? initial : {
    kind: 'linear', angle: 135, stops: [{ color: '#a5b6ffff', position: 0 }, { color: '#22d3eeff', position: 100 }],
  });
  function sendGradient() {
    const next = structuredClone(gradient);
    next.stops.sort((a, b) => a.position - b.position);
    sample.style.background = cssBackground(next);
    update(next);
  }
  const sample = make('div', '', parent);
  sample.className = 'gradient-sample';
  sample.style.background = cssBackground(gradient);
  const type = make('select', '', make('label', 'Tipo de gradiente', parent));
  for (const [value, label] of [['linear', 'Linear'], ['radial', 'Radial']]) make('option', label, type).value = value;
  type.value = gradient.kind;
  const angleLabel = make('label', 'Ângulo', parent);
  const angle = make('input', '', angleLabel);
  angle.type = 'range';
  angle.min = '0';
  angle.max = '360';
  angle.value = String(gradient.angle);
  angleLabel.hidden = gradient.kind !== 'linear';
  angle.oninput = () => { gradient.angle = Number(angle.value); sendGradient(); };
  type.onchange = () => {
    gradient.kind = type.value;
    angleLabel.hidden = type.value !== 'linear';
    sendGradient();
  };
  const stops = make('div', '', parent);
  const add = make('button', 'Adicionar ponto', parent);
  add.type = 'button';
  add.className = 'secondary';
  add.onclick = () => {
    if (gradient.stops.length >= 8) return;
    gradient.stops.push({ color: '#ffffffff', position: 50 });
    renderStops();
    sendGradient();
  };
  function renderStops() {
    stops.replaceChildren();
    add.disabled = gradient.stops.length >= 8;
    for (const [index, point] of gradient.stops.entries()) {
      const group = make('details', '', stops);
      make('summary', 'Ponto ' + (index + 1), group);
      const position = make('input', '', make('label', 'Posição (%)', group));
      position.type = 'range';
      position.max = '100';
      position.value = String(point.position);
      position.oninput = () => { point.position = Number(position.value); sendGradient(); };
      const remove = make('button', 'Remover ponto', group);
      remove.type = 'button';
      remove.className = 'secondary';
      remove.disabled = gradient.stops.length <= 2;
      remove.onclick = () => { gradient.stops.splice(index, 1); renderStops(); sendGradient(); };
      group.addEventListener('toggle', () => {
        if (group.open && !group.querySelector('.color-picker')) {
          colorPicker(group, point.color, color => { point.color = color; sendGradient(); });
        }
      });
    }
  }
  renderStops();
}
