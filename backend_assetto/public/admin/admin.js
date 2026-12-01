const form = document.querySelector('#site-settings');
const statusMessage = form.querySelector('[role="status"]');
const submit = form.querySelector('button');
const fields = ['email', 'phone', 'about'];
const apiBase = document.querySelector('meta[name="assetto-api"]').content.replace(/\/$/, '');
const loginForm = document.querySelector('#admin-login');
const passwordForm = document.querySelector('#admin-password');
const inviteForm = document.querySelector('#admin-invite');
const emailForm = document.querySelector('#admin-email');
const workspace = document.querySelector('#admin-workspace');
const authStatus = document.querySelector('#auth-status');
let accessToken = '';

function adminHeaders() {
  if (!accessToken) throw new Error('Entre com sua conta de administrador.');
  return { Authorization: 'Bearer ' + accessToken };
}

async function auth(endpoint, method = 'GET', body) {
  const response = await fetch(apiBase + '/api/admin-auth/' + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(accessToken ? adminHeaders() : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const result = await response.json();
  if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : 'Confira os dados informados.');
  return result;
}

async function openWorkspace() {
  const user = await auth('me');
  loginForm.hidden = true;
  passwordForm.hidden = true;
  workspace.hidden = false;
  inviteForm.hidden = user.role !== 'owner';
  document.querySelector('#admin-account').textContent = user.email;
}

async function runAuth(action, button) {
  if (button.disabled) return;
  button.disabled = true;
  authStatus.textContent = '';
  try { await action(); }
  catch (error) { authStatus.textContent = error.message; }
  finally { button.disabled = false; }
}

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  runAuth(async () => {
    const data = await auth('login', 'POST', Object.fromEntries(new FormData(loginForm)));
    accessToken = data.access_token;
    loginForm.reset();
    await openWorkspace();
  }, event.submitter);
});
document.querySelector('#recover-password').onclick = event => {
  const email = loginForm.elements.email;
  if (!email.reportValidity()) return;
  runAuth(async () => {
    await auth('recover', 'POST', { email: email.value });
    authStatus.textContent = 'Se a conta estiver cadastrada, você receberá um link por e-mail.';
  }, event.currentTarget);
};
passwordForm.addEventListener('submit', event => {
  event.preventDefault();
  const value = passwordForm.elements.password.value;
  if (!/\p{Lu}/u.test(value) || !/\p{Ll}/u.test(value) || !/\p{Nd}/u.test(value) || !/[^\p{L}\p{N}\s]/u.test(value)) {
    authStatus.textContent = 'Use maiúscula, minúscula, número e caractere especial.';
    return;
  }
  runAuth(async () => {
    await auth('password', 'PUT', Object.fromEntries(new FormData(passwordForm)));
    passwordForm.reset();
    await openWorkspace();
    authStatus.textContent = 'Senha atualizada.';
  }, event.submitter);
});
inviteForm.addEventListener('submit', event => {
  event.preventDefault();
  runAuth(async () => {
    await auth('invite', 'POST', Object.fromEntries(new FormData(inviteForm)));
    inviteForm.reset();
    authStatus.textContent = 'Convite enviado.';
  }, event.submitter);
});
document.querySelector('#admin-logout').onclick = () => location.reload();
emailForm.addEventListener('submit', event => {
  event.preventDefault();
  runAuth(async () => {
    await auth('email', 'PUT', Object.fromEntries(new FormData(emailForm)));
    emailForm.reset();
    authStatus.textContent = 'Confirme a alteração pelos links enviados pelo Supabase.';
  }, event.submitter);
});

const emailLink = new URLSearchParams(location.hash.slice(1));
if (emailLink.has('access_token') || emailLink.has('error')) {
  history.replaceState(null, '', location.pathname + location.search);
  if (['invite', 'recovery'].includes(emailLink.get('type')) && emailLink.get('access_token')) {
    accessToken = emailLink.get('access_token');
    loginForm.hidden = true;
    passwordForm.hidden = false;
  } else if (emailLink.get('type') === 'email_change' && emailLink.get('access_token')) {
    authStatus.textContent = 'E-mail atualizado. Entre com o novo endereço.';
  } else {
    authStatus.textContent = 'Link inválido ou expirado. Solicite um novo link.';
  }
}

async function requestSite(options) {
  const response = await fetch(apiBase + '/api/site', options);
  if (response.status === 401) throw new Error('Sessão inválida ou expirada. Entre novamente.');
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
      headers: { 'Content-Type': 'application/json', ...adminHeaders() },
      body: JSON.stringify(data),
    });
    statusMessage.textContent = 'Informações salvas.';
  } catch (error) {
    statusMessage.textContent = error instanceof TypeError ? 'Falha de conexão. Tente novamente.' : error.message;
  } finally {
    submit.disabled = false;
  }
});
