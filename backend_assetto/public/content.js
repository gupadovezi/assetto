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
      'svg, script, style, [data-email], [data-phone], [role="status"], [data-cms-section]:not([data-cms-section="home.hero"])'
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
