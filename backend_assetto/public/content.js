const solutionCatalog = [
  {
    "slug": "sites",
    "title": "Sites e experiências digitais",
    "home": "Para marcas que querem ser lembradas, não apenas encontradas.",
    "summary": "Presença digital com identidade.",
    "description": "Sites institucionais e landing pages com navegação clara, identidade própria e atenção ao desempenho.",
    "needs": "Apresentar a marca, explicar serviços ou melhorar a experiência de quem chega pelo celular.",
    "icon": "M3 5h18v14H3zM3 9h18"
  },
  {
    "slug": "sistemas",
    "title": "Sistemas personalizados",
    "home": "Quando adaptar o seu negócio a um software pronto deixa de fazer sentido.",
    "summary": "Software que se adapta ao seu negócio.",
    "description": "Sistemas de gestão, portais e dashboards desenhados em torno das regras da operação.",
    "needs": "Centralizar processos, conectar áreas ou evoluir um sistema que já faz parte do trabalho.",
    "icon": "M4 8 12 4l8 4-8 4zM4 12l8 4 8-4M4 16l8 4 8-4"
  },
  {
    "slug": "aplicativos",
    "title": "Aplicativos",
    "home": "Experiências que colocam seu serviço ao alcance das pessoas.",
    "summary": "Seu serviço ao alcance das pessoas.",
    "description": "Aplicativos personalizados para fluxos que precisam estar disponíveis no celular.",
    "needs": "Levar serviços ao público, apoiar equipes em movimento ou integrar notificações ao processo.",
    "icon": "M7 3h10v18H7zM10 17h4"
  },
  {
    "slug": "ia",
    "title": "Inteligência artificial",
    "home": "Inteligência aplicada onde ela realmente pode gerar valor.",
    "summary": "Inteligência aplicada a problemas reais.",
    "description": "Agentes, assistentes, análise de documentos e aprendizado de máquina conectados ao trabalho de quem usa.",
    "needs": "Buscar informações, organizar documentos ou encaminhar tarefas para revisão humana.",
    "icon": "M12 2v5m0 10v5M2 12h5m10 0h5M7 7h10v10H7z"
  },
  {
    "slug": "automacao",
    "title": "Automação de processos",
    "home": "Para que o trabalho repetitivo não ocupe o lugar do trabalho importante.",
    "summary": "Mais espaço para o trabalho importante.",
    "description": "Fluxos que conectam ferramentas, tratam tarefas recorrentes e sinalizam exceções.",
    "needs": "Eliminar a redigitação de informações, acompanhar notificações ou organizar aprovações.",
    "icon": "M5 4v5h5M5 9a8 8 0 1 1 0 7"
  },
  {
    "slug": "integracoes",
    "title": "APIs e integrações",
    "home": "Ferramentas que deixam de trabalhar isoladamente e passam a funcionar juntas.",
    "summary": "Ferramentas que trabalham juntas.",
    "description": "APIs, webhooks e sincronizações para conectar serviços novos e sistemas legados.",
    "needs": "Compartilhar dados de forma controlada, reduzir inconsistências e acompanhar falhas nas trocas.",
    "icon": "m9 7-5 5 5 5m6-10 5 5-5 5m-2-13-2 16"
  },
  {
    "slug": "dados",
    "title": "Engenharia e análise de dados",
    "home": "Transforme informações dispersas em conhecimento para decidir.",
    "summary": "Informação que orienta decisões.",
    "description": "Pipelines, verificações de qualidade e análises para tornar os dados rastreáveis e úteis.",
    "needs": "Consolidar fontes, acompanhar indicadores e entender de onde vêm as diferenças.",
    "icon": "M4 20h16M6 16v-5m6 5V6m6 10v-8"
  },
  {
    "slug": "cloud",
    "title": "Cloud e infraestrutura",
    "home": "Uma base tecnológica preparada para sustentar o que você constrói.",
    "summary": "Uma base preparada para evoluir.",
    "description": "Infraestrutura de aplicação, observabilidade e recuperação planejadas para o contexto do projeto.",
    "needs": "Preparar ambientes, acompanhar o comportamento da aplicação e rever backups e capacidade.",
    "icon": "M6 18a4 4 0 1 1 1-8 5 5 0 0 1 10-1 5 5 0 0 1 0 9z"
  },
  {
    "slug": "consultoria",
    "title": "Consultoria tecnológica",
    "home": "Para quem precisa encontrar a direção certa antes de investir em tecnologia.",
    "summary": "Clareza antes de investir.",
    "description": "Diagnóstico e planejamento para transformar dúvidas técnicas em escolhas que a equipe consegue avaliar.",
    "needs": "Comparar alternativas, definir requisitos e organizar uma sequência de evolução.",
    "icon": "M12 3 20 7v10l-8 4-8-4V7zM12 3v18M4 7l16 10M20 7 4 17"
  }
];

const pageCatalog = {
  inicio: { title: 'Início', layout: '#home-page' },
  sobre: { title: 'Sobre nós' },
  setores: { title: 'Setores atendidos', text: 'Desenvolvemos soluções para equipes de atendimento, operações, comercial e tecnologia. Conte como seu negócio funciona para avaliarmos onde podemos ajudar.' },
  cases: { title: 'Cases' },
  blog: { title: 'Blog' },
  contato: { title: 'Contato', text: 'Conte o que sua empresa precisa e deixe um e-mail para retorno.' },
  agendar: { title: 'Agendar conversa', text: 'Envie sua disponibilidade. Nossa equipe vai retornar para combinar o horário.' },
  'servico-ia': { title: 'Soluções com IA', layout: '#service-page' },
  'servico-sistemas': { title: 'Desenvolvimento de Sistemas', text: 'Sistemas web e ERPs sob medida. Painéis administrativos e relatórios podem fazer parte do escopo.' },
  'servico-sites': { title: 'Criação de Sites', text: 'Sites responsivos e páginas para apresentar serviços e receber novos contatos.' },
  'servico-automacao': { title: 'Automações de Processos', text: 'Integração de WhatsApp, e-mail, planilhas e CRM para reduzir trabalho manual.' },
  'servico-integracoes': { title: 'Integrações e APIs', text: 'Integração entre ERP, CRM e sistemas legados para compartilhar dados.' },
  'servico-cloud': { title: 'Cloud e Banco de Dados', text: 'Infraestrutura em nuvem, backups e gestão de desempenho e segurança.' },
  'servico-consultoria': { title: 'Consultoria em Tecnologia', text: 'Diagnóstico técnico e planejamento para priorizar os próximos projetos.' },
  'servico-aplicativos': { title: 'Aplicativos' },
  'servico-dados': { title: 'Engenharia e análise de dados' },
  'cabecalho-site': { title: 'Cabeçalho', layout: 'header' },
  'rodape-site': { title: 'Rodapé', layout: 'footer' },
};

function getLayoutText(root) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const occurrences = new Map();
  const fields = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const original = node.textContent.trim();
    if (!original || node.parentElement.closest(
      'svg, script, style, [data-email], [data-phone], [data-whatsapp], [data-contact-options], [data-footer-instagram], [role="status"], #solutions-menu, ' +
      '[data-cms-section]:not([data-cms-section="home.hero"])'
    )) continue;
    let hash = 2166136261;
    for (const character of original) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    const count = (occurrences.get(hash) || 0) + 1;
    occurrences.set(hash, count);
    fields.push({ node, original, source: node.textContent, key: (hash >>> 0).toString(36) + '-' + count });
  }
  return fields;
}

function getLayoutBindings(root) {
  const semantic = new Map();
  const markers = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  for (let marker = markers.nextNode(); marker; marker = markers.nextNode()) {
    if (marker.data.startsWith('cms:') && marker.nextSibling?.nodeType === Node.TEXT_NODE) {
      semantic.set(marker.nextSibling, marker.data.slice(4));
    }
  }
  return {
    fields: getLayoutText(root).map(field => ({ ...field, semantic: semantic.get(field.node) })),
    links: [...root.querySelectorAll('[data-cms-href]')].map(anchor => ({
      anchor, key: anchor.dataset.cmsHref, fallback: anchor.getAttribute('href'),
    })),
  };
}

function safeCmsDestination(value) {
  if (typeof value !== 'string' || /[\s\\\x00-\x1f\x7f]/.test(value)) return false;
  if (value.startsWith('#')) return value.length > 1;
  if (value.startsWith('/')) return !value.startsWith('//');
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (/^https:\/\//i.test(value) && !url.username && !url.password && url.port !== '0') ||
    (url.protocol === 'mailto:' && !url.host && !url.hash && !/%0[ad]/i.test(url.search) &&
      /^[^@/?#%]+@[^@/?#%]+\.[^@/?#%]+$/.test(url.pathname));
}

function isCommercialDestination(value) {
  if (/^\/?#(?:contato|agendar)$/.test(value) || value.startsWith('mailto:')) return true;
  const url = URL.parse(value);
  return Boolean(url && ['wa.me', 'whatsapp.com', 'www.whatsapp.com', 'api.whatsapp.com',
    'web.whatsapp.com', 'instagram.com', 'www.instagram.com'].includes(url.hostname));
}

function whatsappDestination(phone) {
  if (typeof phone !== 'string' || !/^\+?[0-9(). -]+$/.test(phone)) return null;
  const digits = phone.replace(/\D/g, '');
  if (phone.startsWith('+')) return /^[1-9]\d{7,14}$/.test(digits) ? 'https://wa.me/' + digits : null;
  const national = digits.replace(/^55(?=\d{10,11}$)/, '');
  return /^[1-9][1-9](?:[2-5]\d{7}|9\d{8})$/.test(national) ? 'https://wa.me/55' + national : null;
}

function applyLayoutContent(bindings, content) {
  const legacy = content?.layout_enabled === false ? {} : content?.layout_text ?? {};
  const semantic = content?.layout_enabled === false ? {} : content?.semantic_content ?? {};
  for (const { node, key, semantic: semanticKey, original, source } of bindings.fields) {
    const value = semanticKey && Object.hasOwn(semantic, semanticKey)
      ? semantic[semanticKey] : Object.hasOwn(legacy, key) ? legacy[key] : undefined;
    // Legacy title endings were displayed on a separate line. Supply a separator
    // when their text is used in the new flowing title.
    const separator = semanticKey === 'home.hero.title.last' && /^[\p{L}\p{N}]/u.test(value ?? '') ? ' ' : '';
    const text = typeof value === 'string' ? source.replace(original, () => separator + value) : source;
    if (node.textContent !== text) node.textContent = text;
  }
  for (const { anchor, key, fallback } of bindings.links) {
    const value = semantic[key];
    const href = safeCmsDestination(value) ? value : fallback;
    if (anchor.getAttribute('href') !== href) anchor.setAttribute('href', href);
  }
}
