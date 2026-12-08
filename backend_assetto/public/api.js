const apiBase = document.querySelector('meta[name="assetto-api"]')?.content.replace(/\/$/, '') || '';

async function request(endpoint, options) {
  if (typeof previewRuntime !== 'undefined') return previewRuntime.request(endpoint, options);
  const response = await fetch(apiBase + '/api/' + endpoint, options);
  if (response.status === 401) throw new Error('Chave de administrador inválida.');
  if (response.status === 422) throw new Error('Confira os dados informados e tente novamente.');
  if (response.status === 404) throw new Error('Conteúdo indisponível.');
  if (!response.ok) throw new Error('Serviço indisponível. Tente novamente em instantes.');
  return response.json();
}

function send(endpoint, data, method = 'POST', headers = {}) {
  return request(endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data),
  });
}
