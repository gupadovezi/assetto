const pageCatalog = {
  inicio: { title: 'Início', layout: '#home-page' },
  sobre: { title: 'Sobre nós' },
  setores: { title: 'Setores atendidos', text: 'Desenvolvemos soluções para equipes de atendimento, operações, comercial e tecnologia. Conte como seu negócio funciona para avaliarmos onde podemos ajudar.' },
  cases: { title: 'Cases' },
  blog: { title: 'Blog' },
  contato: { title: 'Contato', text: 'Conte o que sua empresa precisa e deixe um e-mail para retorno.' },
  agendar: { title: 'Agendar conversa', text: 'Envie sua disponibilidade. Nossa equipe vai retornar para combinar o horário.' },
  'servico-ia': { title: 'Soluções com IA', layout: '#service-page' },
  'servico-sistemas': { title: 'Desenvolvimento de Sistemas', text: 'Sistemas web e ERPs sob medida, com painel administrativo e relatórios.' },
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
    if (!original || node.parentElement.closest('svg, script, style, [data-email], [data-phone], [role="status"]')) continue;
    let hash = 2166136261;
    for (const character of original) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
    const count = (occurrences.get(hash) || 0) + 1;
    occurrences.set(hash, count);
    fields.push({ node, original, key: (hash >>> 0).toString(36) + '-' + count });
  }
  return fields;
}
