const iconSets = {
  studio: ['M2 4h20v13H2z M8 21h8 M12 17v4', 'M5 3h14v18H5z M11 18h2', 'M8 2h8v20H8z M11 19h2'],
  console: ['M3 5h18v14H3z M3 13h5l2 2h4l2-2h5', 'M4 5h16l-6 7v6l-4 2v-8z', 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z'],
  mobile: ['M3 11l9-7 9 7 M6 10v10h12V10', 'M5 4h14v16H5z M8 9h8 M8 14h6', 'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5z M10 21h4'],
  network: ['M6 3h8l4 4v14H6z M14 3v5h4', 'M6 6h12v12H6z M9 2v4m6-4v4m-6 12v4m6-4v4 M2 9h4m-4 6h4m12-6h4m-4 6h4', 'M3 12l6 6L21 6'],
  flow: ['M9 4l9 8-9 8z', 'M4 12l5 5L20 6', 'M4 5h16v14H4z M8 12h8m-3-3 3 3-3 3', 'M12 3 2 21h20z M12 9v5m0 3v1'],
  exchange: ['M3 12h17m-5-5 5 5-5 5', 'M21 12H4m5-5-5 5 5 5', 'M20 9a8 8 0 1 0 0 7m0-12v5h-5'],
  analytics: ['M3 5h18v14H3z M3 10h18m-12 0v9', 'M4 5h16l-6 7v6l-4 2v-8z', 'M4 20h16M7 17V9m5 8V5m5 12v-5'],
  stack: ['M3 4h18v13H3z M8 21h8', 'M3 8l9-5 9 5-9 5z M3 14l9 5 9-5', 'M5 6a7 3 0 1 0 14 0 7 3 0 1 0-14 0m0 0v12a7 3 0 0 0 14 0V6', 'M5 8a8 8 0 1 1 0 8m0-13v5h5'],
  roadmap: ['M10 5a5 5 0 1 0 0 10 5 5 0 1 0 0-10m4 9 5 5', 'M4 12h6m0 0 5-6h5m-10 6 5 6h5', 'M4 12l5 5L20 6'],
};

function demoNode(parent, tag, className, value = '') {
  const node = element(tag, value, parent);
  if (className) node.className = className;
  return node;
}

function editDemoStates(node, route, property, initial) {
  const values = [...initial];
  let active = -1;
  for (const [index, fallback] of values.entries()) {
    bindVisual(route, 'demo.states.' + (index + 1) + '.' + property, node, {
      fallback,
      read: () => values[index],
      write(value) {
        values[index] = value;
        if (active === index) node.textContent = value;
      },
    });
  }
  return index => {
    active = index;
    node.textContent = values[index];
  };
}

function demoIcon(parent, pathData) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', pathData);
  svg.append(path);
  parent.append(svg);
}

function sceneLines(parent, paths, viewBox = '0 0 320 160') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('demo-scene-lines');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('preserveAspectRatio', 'none');
  for (const shape of paths) {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', shape);
    svg.append(path);
  }
  parent.prepend(svg);
  return svg;
}

function studio(stage, controls) {
  stage.classList.add('demo-workbench');
  stage.append(controls);
  const display = demoNode(stage, 'div', 'demo-device-bay');
  display.setAttribute('aria-hidden', 'true');
  const windowFrame = demoNode(display, 'div', 'demo-screen demo-browser');
  const chrome = demoNode(windowFrame, 'div', 'showcase-browser-bar');
  demoNode(chrome, 'span', '', 'assetto / experiência');
  const viewport = demoNode(windowFrame, 'div', 'showcase-viewport');
  const copy = demoNode(viewport, 'div', 'showcase-copy');
  demoNode(copy, 'small', '', 'EXPERIÊNCIA DIGITAL');
  const title = demoNode(copy, 'strong', '');
  demoNode(viewport, 'div', 'showcase-orbit');
  const details = demoNode(windowFrame, 'div', 'showcase-detail');
  for (const label of ['Descobrir', 'Comparar', 'Conversar']) demoNode(details, 'span', '', label);
  return (index, state) => {
    display.dataset.device = ['desktop', 'tablet', 'phone'][index];
    title.textContent = state[1];
  };
}

function consoleDemo(stage, controls, { route }) {
  const consoleFrame = demoNode(stage, 'div', 'demo-console-frame');
  const toolbar = demoNode(consoleFrame, 'div', 'operations-toolbar');
  demoNode(toolbar, 'span', 'operations-mark', 'A');
  demoNode(toolbar, 'strong', '', 'Central de operações');
  demoNode(toolbar, 'small', '', 'Ambiente conceitual');
  const rail = demoNode(consoleFrame, 'div', 'demo-console-rail');
  demoNode(rail, 'span', 'demo-chrome-label', 'ÁREA DE TRABALHO');
  rail.append(controls);
  const desk = demoNode(consoleFrame, 'div', 'operation-desk');
  desk.setAttribute('aria-hidden', 'true');
  const breadcrumb = demoNode(desk, 'span', 'operations-crumb');
  const status = demoNode(desk, 'strong', 'operations-title');
  const rows = demoNode(desk, 'div', 'operation-rows');
  const activity = demoNode(desk, 'div', 'operations-activity');
  const showContext = editDemoStates(breadcrumb, route, 'context',
    ['Fila de entrada / OS–014', 'Encaminhamento / OS–014', 'Controle de acesso / OS–014']);
  const showStatus = editDemoStates(status, route, 'status',
    ['Pedido recebido', 'Validação para análise', 'Quem pode atuar']);
  const showActivity = editDemoStates(activity, route, 'activity', [
    'Próximo passo · Identificar a área responsável',
    'Registro · Regras verificadas e pedido encaminhado',
    'Registro · Permissões vinculadas à função',
  ]);
  const examples = [
    [['Ordem de manutenção', 'Recebida'], ['Documento do pedido', 'Anexado'], ['Responsável', 'A definir']],
    [['Dados do pedido', 'Conferidos'], ['Área responsável', 'Operações'], ['Próxima ação', 'Analisar']],
    [['Operação', 'Pode editar'], ['Coordenação', 'Pode aprovar'], ['Consulta', 'Somente leitura']],
  ];
  return index => {
    desk.dataset.workspace = index;
    showContext(index);
    showStatus(index);
    showActivity(index);
    rows.replaceChildren();
    for (const [label, state] of examples[index]) {
      const row = demoNode(rows, 'div', 'operation-row');
      demoNode(row, 'span', '', label);
      demoNode(row, 'strong', '', state);
    }
  };
}

function phone(stage, controls, data) {
  const phones = demoNode(stage, 'div', 'demo-phones');
  const background = demoNode(phones, 'div', 'demo-screen demo-phone-shadow');
  background.setAttribute('aria-hidden', 'true');
  demoNode(background, 'span', 'phone-notch');
  const next = demoNode(background, 'span', 'phone-next');
  const active = demoNode(phones, 'div', 'demo-screen demo-phone-current');
  demoNode(active, 'span', 'phone-notch');
  const app = demoNode(active, 'div', 'phone-app');
  app.setAttribute('aria-hidden', 'true');
  const header = demoNode(app, 'strong', '');
  const widget = demoNode(app, 'div', 'phone-widget');
  const caption = demoNode(widget, 'span', '');
  const description = demoNode(widget, 'small', '');
  const showStatus = editDemoStates(caption, data.route, 'status',
    ['Seus serviços', 'Pedido em análise', 'Atualização disponível']);
  active.append(controls);
  return (index, [label, text]) => {
    active.dataset.screen = index;
    header.textContent = label;
    showStatus(index);
    description.textContent = text;
    next.textContent = data.states[(index + 1) % data.states.length][0];
  };
}

function exchange(stage, controls, { route }) {
  demoNode(stage, 'span', 'demo-endpoint', 'Portal');
  const bus = demoNode(stage, 'div', 'demo-bus');
  const transmission = demoNode(bus, 'div', 'exchange-transmission');
  transmission.setAttribute('aria-hidden', 'true');
  const packet = demoNode(transmission, 'span', 'exchange-packet');
  const status = demoNode(bus, 'span', 'exchange-status');
  const showStatus = editDemoStates(status, route, 'status',
    ['Envio de pedido', 'Recebimento confirmado', 'Entrega interrompida']);
  bus.append(controls);
  demoNode(stage, 'span', 'demo-endpoint', 'Gestão');
  let animation;
  return index => {
    packet.textContent = ['→', '←', '↻'][index];
    showStatus(index);
    bus.dataset.packet = index;
    animation?.cancel();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches &&
        !stage.closest('[data-appearance-still]') && typeof packet.animate === 'function') {
      const offsets = [[0, 100], [100, 0], [0, 50]][index];
      animation = packet.animate(offsets.map(left => ({ left: left + '%' })), { duration: 340 });
    }
  };
}

function analytics(stage, controls, { route }) {
  const plot = demoNode(stage, 'div', 'demo-plot');
  plot.append(controls);
  const chart = demoNode(plot, 'div', 'demo-chart');
  chart.setAttribute('aria-hidden', 'true');
  const bars = Array.from({ length: 5 }, () => demoNode(chart, 'span', ''));
  const axis = demoNode(plot, 'div', 'analytics-axis');
  for (const label of ['Entradas', 'Tratamento', 'Saída']) demoNode(axis, 'span', '', label);
  const stateLabel = demoNode(plot, 'span', 'analytics-state');
  const showStatus = editDemoStates(stateLabel, route, 'status',
    ['Fontes reunidas', 'Registros revisados', 'Visão consolidada']);
  return index => {
    const values = [[42, 76, 54, 86, 70], [35, 59, 50, 70, 58], [49, 55, 62, 68, 74]];
    bars.forEach((bar, i) => bar.style.setProperty('--bar', values[index][i] / 100));
    showStatus(index);
    plot.dataset.series = index;
  };
}

function connectedScene(stage, controls, paths, captions, route) {
  const diagram = demoNode(stage, 'div', 'connected-scene');
  sceneLines(diagram, paths);
  diagram.append(controls);
  const status = demoNode(diagram, 'p', 'scene-status');
  const showStatus = editDemoStates(status, route, 'status', captions);
  return index => {
    stage.dataset.step = index;
    showStatus(index);
  };
}

function network(stage, controls, { route }) {
  return connectedScene(stage, controls,
    ['M35 81H92Q112 81 129 64L160 38', 'M160 38l31 26q17 17 37 17h57'],
    ['Fontes autorizadas', 'Contexto sendo preparado', 'Revisão antes de agir'], route);
}

function runWorkflow(stage, output, route) {
  const workflow = demoNode(stage, 'div', 'workflow-scene');
  workflow.dataset.step = 'idle';
  const canvas = demoNode(workflow, 'div', 'workflow-canvas');
  sceneLines(canvas, ['M53 32H160', 'M160 32H267', 'M160 32V109'], '0 0 320 142');
  const pipeline = demoNode(canvas, 'ol', 'workflow-pipeline');
  const nodes = ['Evento', 'Validação', 'Execução', 'Exceção'].map((label, index) => {
    const node = demoNode(pipeline, 'li', 'workflow-node');
    demoIcon(node, iconSets.flow[index]);
    bindVisual(route, 'demo.states.' + (index + 1) + '.label', demoNode(node, 'span', '', label));
    return node;
  });
  const actions = demoNode(workflow, 'div', 'workflow-actions');
  const run = demoNode(actions, 'button', 'workflow-run', 'Executar fluxo');
  const fail = demoNode(actions, 'button', 'workflow-fail', 'Simular exceção');
  bindVisual(route, 'demo.run', run);
  bindVisual(route, 'demo.exception', fail);
  run.type = fail.type = 'button';
  const showStatus = editDemoStates(output, route, 'description', [
    'Uma solicitação iniciou o fluxo.',
    'As regras conferem os dados recebidos.',
    'Dados válidos. Solicitação encaminhada para execução.',
    'Dados incompletos. A solicitação foi desviada para revisão humana.',
  ]);
  let timer;
  function mark(index, branch) {
    workflow.dataset.step = index;
    const route = branch ? [0, 1, 3] : [0, 1, 2];
    nodes.forEach((node, i) => {
      node.classList.toggle('workflow-current', i === index);
      node.classList.toggle('workflow-done', route.includes(i) && route.indexOf(i) < route.indexOf(index));
    });
    showStatus(index);
  }
  function play(branch) {
    clearTimeout(timer);
    const target = branch ? 3 : 2;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches ||
        stage.closest('[data-appearance-still]')) {
      mark(target, branch);
      return;
    }
    mark(0, branch);
    timer = setTimeout(() => {
      if (!stage.isConnected) return;
      mark(1, branch);
      timer = setTimeout(() => {
        if (stage.isConnected) mark(target, branch);
      }, 460);
    }, 420);
  }
  run.onclick = () => play(false);
  fail.onclick = () => play(true);
  output.textContent = 'Execute um pedido para acompanhar o processamento ou simule o desvio para revisão.';
  bindVisual(route, 'demo.introduction', output, {
    write(value) { if (workflow.dataset.step === 'idle') output.textContent = value; },
  });
}

function cloud(stage, controls, { route }) {
  const tower = demoNode(stage, 'div', 'cloud-tower');
  sceneLines(tower, ['M15 135l145 20 145-20M20 104l140 20 140-20M160 18v130']);
  tower.append(controls);
  const status = demoNode(tower, 'p', 'scene-status');
  const showStatus = editDemoStates(status, route, 'status',
    ['Entrada da aplicação', 'Integrações e tarefas', 'Persistência', 'Restauração']);
  return index => {
    tower.dataset.layer = index;
    showStatus(index);
  };
}

function roadmap(stage, controls, { route }) {
  const track = demoNode(stage, 'div', 'strategy-track');
  sceneLines(track, ['M38 130Q93 130 148 84T285 25', 'M147 85Q208 120 285 104']);
  const note = demoNode(track, 'div', 'strategy-note');
  demoNode(note, 'span', '', 'ROTEIRO DA DECISÃO');
  const status = demoNode(note, 'strong', '');
  const showStatus = editDemoStates(status, route, 'status',
    ['Entender o contexto', 'Comparar alternativas', 'Escolher um caminho']);
  stage.append(controls);
  return index => {
    track.dataset.milestone = index;
    showStatus(index);
  };
}

const arrange = {
  studio, console: consoleDemo, mobile: phone, network,
  exchange, analytics, stack: cloud, roadmap,
};

export function demonstration(parent, data, route) {
  const demo = demoNode(parent, 'figure', 'service-scene demo-' + data.layout);
  demo.dataset.contentField = 'demonstration';
  registerAppearance(route, 'section', 'service.demo', demo);
  demo.setAttribute('aria-label', data.demoTitle);
  const stage = demoNode(demo, 'div', 'demo-stage');
  const caption = demoNode(demo, 'figcaption', 'scene-caption');
  bindVisual(route, 'demo.caption', demoNode(caption, 'span', 'eyebrow',
    data.layout === 'analytics' ? 'Dados demonstrativos' : 'Demonstração conceitual'));
  const output = demoNode(caption, 'span', 'demo-output');
  output.setAttribute('aria-live', 'polite');
  if (data.layout === 'flow') {
    runWorkflow(stage, output, route);
    return;
  }
  const controls = demoNode(stage, 'div', 'demo-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', data.demoTitle);
  const states = data.states.map(state => [...state]);
  let selected = 0;
  let repaint;
  const buttons = states.map(([label, description], index) => {
    const button = demoNode(controls, 'button', 'demo-choice');
    button.type = 'button';
    demoIcon(button, iconSets[data.layout][index]);
    const compactLabel = data.layout === 'mobile' && index === 1 ? 'Andamento' : label;
    if (compactLabel !== label) button.setAttribute('aria-label', label);
    const caption = demoNode(button, 'span', '', compactLabel);
    bindVisual(route, 'demo.states.' + (index + 1) + '.label', caption, {
      write(value) {
        states[index][0] = value;
        caption.textContent = value;
        button.setAttribute('aria-label', value);
        if (selected === index) repaint?.();
      },
    });
    bindVisual(route, 'demo.states.' + (index + 1) + '.description', caption, {
      fallback: description,
      read: () => states[index][1],
      write(value) {
        states[index][1] = value;
        if (selected === index) repaint?.();
      },
    });
    button.onclick = () => select(index);
    return button;
  });
  const update = arrange[data.layout](stage, controls, { ...data, route, states });
  function select(index) {
    selected = index;
    update(index, states[index]);
    buttons.forEach((button, position) => {
      button.setAttribute('aria-pressed', String(position === index));
    });
    output.textContent = states[index][1];
  }
  repaint = () => select(selected);
  select(0);
}
