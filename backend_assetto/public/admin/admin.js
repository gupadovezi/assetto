const apiBase = document.querySelector('meta[name="assetto-api"]').content.replace(/\/$/, '');
const loginForm = document.querySelector('#admin-login');
const passwordForm = document.querySelector('#admin-password');
const inviteForm = document.querySelector('#admin-invite');
const emailForm = document.querySelector('#admin-email');
const workspace = document.querySelector('#admin-workspace');
let authStatus = document.querySelector('#auth-status');
let accessToken = '';

for (const input of document.querySelectorAll('input[type="password"]')) {
  const field = document.createElement('span');
  field.className = 'password-field';
  input.before(field);
  field.append(input);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'password-toggle';
  toggle.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z"/>
    <circle cx="12" cy="12" r="2.5"/>
    <path class="password-slash" d="m4 4 16 16"/>
  </svg>`;
  field.append(toggle);

  function setVisibility(visible) {
    input.type = visible ? 'text' : 'password';
    toggle.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
    toggle.title = visible ? 'Ocultar senha' : 'Mostrar senha';
    toggle.querySelector('.password-slash').style.display = visible ? '' : 'none';
  }
  setVisibility(false);
  toggle.addEventListener('click', () => setVisibility(input.type === 'password'));
  input.form.addEventListener('submit', () => setVisibility(false));
  input.form.addEventListener('reset', () => setVisibility(false));
}

function adminHeaders() {
  if (!accessToken) throw new Error('Entre com sua conta de administrador.');
  return { Authorization: 'Bearer ' + accessToken };
}

async function auth(endpoint, method = 'GET', body, signal) {
  const response = await fetch(apiBase + '/api/admin-auth/' + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json', ...(accessToken ? adminHeaders() : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    if ([401, 403].includes(response.status) && ['me', 'password'].includes(endpoint)) {
      invalidateAdminSession();
    }
    const fallback = response.status >= 500 || response.ok
      ? 'O serviço de autenticação não respondeu normalmente. Tente novamente mais tarde.'
      : 'Confira os dados informados.';
    throw new Error(typeof result?.detail === 'string' ? result.detail : fallback);
  }
  return result;
}

function invalidateAdminSession() {
  accessToken = '';
  if (workspace.hidden) {
    passwordForm.hidden = true;
    loginForm.hidden = false;
    return;
  }
  workspace.hidden = true;
  location.reload();
}

async function openWorkspace() {
  const user = await auth('me');
  loginForm.hidden = true;
  passwordForm.hidden = true;
  workspace.hidden = false;
  inviteForm.hidden = user.role !== 'owner';
  document.querySelector('#admin-account').textContent = user.email;
  document.querySelector('#header-account').textContent = user.email;
  document.querySelector('#auth-panel').hidden = true;
  authStatus = document.querySelector('#workspace-status');
  await startWorkspace(user.email);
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
    const result = await auth('password', 'PUT', { password: value });
    passwordForm.reset();
    invalidateAdminSession();
    authStatus.textContent = result.sessions_revoked
      ? 'Senha atualizada. Entre novamente.'
      : 'Senha atualizada. Entre novamente. O encerramento das outras sessões não foi confirmado.';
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
document.querySelector('#admin-logout').onclick = async event => {
  event.currentTarget.disabled = true;
  try {
    await flushWorkspace();
    await auth('logout', 'POST', undefined, AbortSignal.timeout(5000));
  } catch {
    // Local logout must also work if the provider has expired or cannot be reached.
  } finally {
    invalidateAdminSession();
  }
};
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
