const contactIconPaths = {
  email: 'M3 5h18v14H3z M3 6l9 7 9-7',
  instagram: 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M17.5 6.5h.1',
};

const provisionalWhatsApp = 'https://wa.me/5511972915771';
const serviceContactTopics = {
  sites: 'um projeto de site ou experiência digital',
  sistemas: 'um sistema personalizado',
  aplicativos: 'um aplicativo',
  ia: 'uma solução com inteligência artificial',
  automacao: 'automação de processos',
  integracoes: 'integrações e APIs',
  dados: 'engenharia e análise de dados',
  cloud: 'cloud e infraestrutura',
  consultoria: 'consultoria tecnológica',
};

function contactDestinations(data, solution) {
  const subject = solution?.title;
  const context = Object.hasOwn(serviceContactTopics, solution?.slug)
    ? serviceContactTopics[solution.slug] : 'um projeto';
  const message = encodeURIComponent('Olá! Conheci a ASSETTO pelo site e gostaria de conversar sobre ' +
    context + '.');
  const whatsapp = whatsappDestination(data.phone) || provisionalWhatsApp;
  return {
    whatsapp: whatsapp + '?text=' + message,
    email: data.email ? 'mailto:' + data.email +
      (subject ? '?subject=' + encodeURIComponent(subject) + '&body=' + message : '') : null,
    instagram: data.instagram || null,
  };
}

let contactDialog;
let previousFocus;
let previousScroll;

function getContactDialog() {
  if (contactDialog) return contactDialog;
  contactDialog = document.createElement('dialog');
  contactDialog.className = 'commercial-dialog';
  contactDialog.setAttribute('aria-labelledby', 'commercial-dialog-title');
  contactDialog.setAttribute('aria-describedby', 'commercial-dialog-description');
  contactDialog.innerHTML = `
    <div class="dialog-navigation">
      <button type="button" data-dialog-close>← Voltar</button>
      <button type="button" data-dialog-close aria-label="Fechar">×</button>
    </div>
    <h2 id="commercial-dialog-title" tabindex="-1"></h2>
    <p id="commercial-dialog-description"></p>
    <div class="dialog-actions"></div>`;
  for (const button of contactDialog.querySelectorAll('[data-dialog-close]')) {
    button.onclick = () => contactDialog.close();
  }
  contactDialog.addEventListener('close', () => {
    if (previousFocus?.getClientRects().length) previousFocus.focus({ preventScroll: true });
    else document.querySelector('[data-action="toggleMenu"]')?.focus({ preventScroll: true });
    window.scrollTo(previousScroll.x, previousScroll.y);
  });
  document.body.append(contactDialog);
  return contactDialog;
}

function contactOption(parent, href, label, description, icon) {
  const action = document.createElement(href ? 'a' : 'div');
  action.className = 'dialog-option';
  if (href) action.href = href;
  else {
    action.classList.add('dialog-option-unavailable');
    action.setAttribute('aria-disabled', 'true');
  }
  action.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${contactIconPaths[icon]}"/></svg>`;
  const copy = document.createElement('span');
  const title = document.createElement('strong');
  const help = document.createElement('small');
  title.textContent = label;
  help.textContent = description;
  copy.append(title, help);
  action.append(copy);
  if (icon === 'instagram' && href) {
    action.target = '_blank';
    action.rel = 'noopener';
  }
  if (href) action.addEventListener('click', () => contactDialog.close());
  parent.append(action);
}

function showCommercialDialog(mode, destinations, opener) {
  const dialog = getContactDialog();
  if (dialog.open) return;
  previousFocus = opener;
  previousScroll = { x: scrollX, y: scrollY };
  const title = dialog.querySelector('h2');
  const description = dialog.querySelector('p');
  const actions = dialog.querySelector('.dialog-actions');
  actions.replaceChildren();
  if (mode === 'whatsapp' && destinations.whatsapp) {
    title.textContent = 'Vamos conversar pelo WhatsApp?';
    description.textContent = 'Você será redirecionado ao WhatsApp para iniciar uma conversa sobre seu projeto.';
    const open = document.createElement('a');
    open.className = 'public-button primary whatsapp-action';
    open.href = destinations.whatsapp;
    open.target = '_blank';
    open.rel = 'noopener';
    open.textContent = 'Abrir WhatsApp';
    open.addEventListener('click', () => dialog.close());
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'public-button secondary';
    cancel.textContent = 'Agora não';
    cancel.onclick = () => dialog.close();
    actions.append(open, cancel);
  } else {
    title.textContent = 'Como prefere conversar?';
    description.textContent = 'Escolha o canal mais confortável para você.';
    if (destinations.email) contactOption(actions, destinations.email, 'E-mail',
      'Abre seu aplicativo de e-mail.', 'email');
    contactOption(actions, destinations.instagram, 'Instagram',
      destinations.instagram ? 'Abre o perfil institucional da ASSETTO.' : 'Em breve', 'instagram');
  }
  dialog.showModal();
  title.focus({ preventScroll: true });
}

function connectContactAction(control, destinations, mode) {
  if (!control) return;
  control.setAttribute('aria-haspopup', 'dialog');
  control.addEventListener('click', event => {
    event.preventDefault();
    showCommercialDialog(mode, destinations, control);
  });
}
