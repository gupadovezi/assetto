const form = document.querySelector('#site-settings');
const statusMessage = form.querySelector('[role="status"]');
const submit = form.querySelector('button');
const fields = ['email', 'phone', 'about'];
const apiBase = document.querySelector('meta[name="assetto-api"]').content.replace(/\/$/, '');
const adminKey = document.querySelector('#admin-key');

async function requestSite(options) {
  const response = await fetch(apiBase + '/api/site', options);
  if (response.status === 401) throw new Error('Chave de administrador inválida.');
  if (response.status === 422) throw new Error('Confira os dados informados e tente novamente.');
  if (!response.ok) throw new Error('Serviço indisponível. Tente novamente em instantes.');
  return response.json();
}

requestSite().then(data => {
  for (const field of fields) form.elements[field].value = data[field];
  submit.disabled = false;
}).catch(() => {
  statusMessage.textContent = 'Não foi possível carregar as informações. Recarregue a página para tentar novamente.';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const data = Object.fromEntries(fields.map(field => [field, form.elements[field].value.trim()]));
  submit.disabled = true;
  statusMessage.textContent = 'Salvando…';
  try {
    await requestSite({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': adminKey.value },
      body: JSON.stringify(data),
    });
    statusMessage.textContent = 'Informações salvas.';
  } catch (error) {
    statusMessage.textContent = error instanceof TypeError ? 'Falha de conexão. Tente novamente.' : error.message;
  } finally {
    submit.disabled = false;
  }
});
