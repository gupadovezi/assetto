const channelGroups = [
  ['WhatsApp', 'contact', 'Número internacional e mensagem inicial. Use {servico} para manter o contexto.', [
    ['whatsapp_enabled', 'Canal ativo', 'checkbox'],
    ['whatsapp_country', 'Código do país', 'tel', 5],
    ['whatsapp_area', 'DDD', 'tel', 8],
    ['whatsapp_number', 'Número', 'tel', 20],
    ['whatsapp_message', 'Mensagem inicial', 'textarea', 500],
  ]],
  ['E-mail', 'contact', 'Abre diretamente o aplicativo de e-mail do visitante.', [
    ['email_enabled', 'Canal ativo', 'checkbox'],
    ['email', 'Endereço comercial', 'email', 254],
    ['email_subject', 'Assunto padrão', 'text', 180, true],
  ]],
  ['Instagram', 'service', 'Quando ativado sem perfil, aparece como Em breve.', [
    ['instagram_enabled', 'Canal ativo', 'checkbox'],
    ['instagram_url', 'URL do perfil institucional', 'url', 100, true],
  ]],
  ['Formulário de contato', 'page', 'Usa o formulário existente do site.', [
    ['form_enabled', 'Formulário ativo', 'checkbox'],
    ['form_label', 'Texto da chamada', 'text', 80],
    ['form_destination', 'Destino da chamada', 'select'],
    ['form_recipient', 'Destinatário da notificação', 'email', 254, true],
    ['form_instructions', 'Instruções', 'textarea', 400, true],
    ['form_success', 'Mensagem de confirmação', 'text', 220, true],
    ['form_error', 'Mensagem de erro', 'text', 220, true],
  ]],
  ['Agendamento', 'page', 'O formulário registra a solicitação. A agenda HTTPS é opcional.', [
    ['booking_enabled', 'Agendamento disponível', 'checkbox'],
    ['booking_url', 'Endereço HTTPS da agenda', 'url', 500, true],
    ['booking_recipient', 'Destinatário das notificações de agenda', 'email', 254, true],
    ['booking_instructions', 'Instruções de agendamento', 'textarea', 400, true],
    ['booking_success', 'Mensagem de confirmação', 'text', 220, true],
    ['booking_error', 'Mensagem de erro', 'text', 220, true],
  ]],
];
let channelState;
const formChannelFields = {
  form: [['name', 'Nome', true], ['email', 'E-mail', true], ['company', 'Empresa'],
    ['phone', 'Telefone'], ['message', 'Como podemos ajudar?', true]],
  booking: [['name', 'Nome', true], ['email', 'E-mail', true], ['company', 'Empresa'],
    ['phone', 'Telefone'], ['preferred_datetime_text', 'Dia ou horário de preferência'],
    ['notes', 'Como podemos ajudar?']],
};

function channelDraftForPreview(snapshot = channelState?.draft) {
  if (!snapshot) return null;
  const { form_recipient: _recipient, booking_recipient: _bookingRecipient, ...publicDraft } = snapshot;
  return publicDraft;
}

function channelSnapshot() {
  const values = {};
  for (const [, , , fields] of channelGroups) {
    for (const [key, , type] of fields) {
      const input = contactForm.elements[key];
      values[key] = type === 'checkbox' ? input.checked : input.value.trim();
    }
  }
  values.whatsapp_service_messages = Object.fromEntries(solutionCatalog
    .map(({ slug }) => [slug, contactForm.elements['service-message-' + slug].value.trim()])
    .filter(([, text]) => text));
  values.form_recipient ||= null;
  values.booking_recipient ||= null;
  for (const [prefix, fields] of Object.entries(formChannelFields)) {
    values[prefix + '_field_labels'] = Object.fromEntries(fields
      .map(([key]) => [key, contactForm.elements[prefix + '-label-' + key].value.trim()])
      .filter(([, value]) => value));
    values[prefix + '_required_fields'] = fields.filter(([key, , required]) =>
      !required && contactForm.elements[prefix + '-require-' + key].checked).map(([key]) => key);
    values[prefix + '_hidden_fields'] = fields.filter(([key, , required]) =>
      !required && contactForm.elements[prefix + '-hide-' + key].checked).map(([key]) => key);
  }
  return values;
}

function showChannelStates() {
  for (const [name, , , fields] of channelGroups) {
    const enabled = contactForm.elements[fields[0][0]].checked;
    const incomplete = fields.some(([key]) => !contactForm.elements[key].validity.valid);
    const pendingInstagram = name === 'Instagram' && !contactForm.elements.instagram_url.value.trim();
    contactForm.querySelector('[data-channel-state="' + fields[0][0] + '"]').textContent =
      !enabled ? 'Desativado na edição' : incomplete ? 'Configuração incompleta na edição'
        : pendingInstagram ? 'Ativo na edição · Em breve' : 'Ativo na edição';
    const published = channelState.published;
    contactForm.querySelector('[data-channel-published="' + fields[0][0] + '"]').textContent =
      'Publicado · ' + (!published[fields[0][0]] ? 'Desativado'
        : name === 'Instagram' && !published.instagram_url ? 'Em breve' : 'Ativo');
  }
}

function recoverOldChannels(legacy) {
  if (!legacy) return null;
  const recovered = legacy.email ? { email: legacy.email } : {};
  const number = whatsappDestination(legacy.phone);
  const digits = number?.split('/').at(-1);
  if (digits?.startsWith('55') && [12, 13].includes(digits.length)) {
    Object.assign(recovered, {
      whatsapp_country: '55', whatsapp_area: digits.slice(2, 4), whatsapp_number: digits.slice(4),
    });
  }
  return recovered;
}

function syncChannelForm(state, local = null) {
  channelState = state;
  const values = { ...state.published, ...state.draft, ...local };
  if (values.email?.trim().toLowerCase() === 'contato@assetto.com.br') {
    values.email = 'contato@assettotech.com.br';
  }
  for (const [, , , fields] of channelGroups) {
    for (const [key, , type] of fields) {
      const input = contactForm.elements[key];
      if (type === 'checkbox') input.checked = values[key];
      else {
        input.value = values[key] ?? '';
        if (['whatsapp_country', 'whatsapp_area', 'whatsapp_number'].includes(key)) {
          input.defaultValue = input.value;
        }
      }
    }
  }
  for (const { slug } of solutionCatalog) {
    contactForm.elements['service-message-' + slug].value = values.whatsapp_service_messages?.[slug] ?? '';
  }
  for (const [prefix, fields] of Object.entries(formChannelFields)) {
    for (const [key, , required] of fields) {
      contactForm.elements[prefix + '-label-' + key].value = values[prefix + '_field_labels']?.[key] || '';
      if (!required) {
        contactForm.elements[prefix + '-require-' + key].checked =
          values[prefix + '_required_fields']?.includes(key) || false;
        contactForm.elements[prefix + '-hide-' + key].checked =
          values[prefix + '_hidden_fields']?.includes(key) || false;
      }
    }
  }
  showChannelStates();
}

async function setupChannels() {
  const status = contactForm.querySelector('[role="status"]');
  const cards = document.querySelector('#channel-fields');
  contactForm.inert = true;
  try {
    const state = await adminRequest('site/admin/channels');
    for (const [title, icon, description, fields] of channelGroups) {
      const card = make('fieldset', '', cards);
      addIcon(make('legend', title, card), icon);
      make('p', description, card).className = 'muted';
      const indicator = make('p', '', card);
      indicator.dataset.channelState = fields[0][0];
      make('small', '', card).dataset.channelPublished = fields[0][0];
      for (const [key, caption, type, length, optional] of fields) {
        const label = make('label', caption, card);
        if (type === 'checkbox') label.className = 'channel-toggle';
        const input = make(['textarea', 'select'].includes(type) ? type : 'input', '', label);
        input.name = key;
        if (input.tagName === 'INPUT') input.type = type;
        if (length) input.maxLength = length;
        input.required = type !== 'checkbox' && !optional;
        if (type === 'select') {
          make('option', 'Contato', input).value = '/#contato';
          make('option', 'Agendar conversa', input).value = '/#agendar';
        }
      }
      if (title === 'WhatsApp') {
        const messages = make('details', '', card);
        make('summary', 'Mensagens por serviço', messages);
        make('small', 'Em branco, usa a mensagem inicial padrão.', messages);
        for (const { slug, title: serviceTitle } of solutionCatalog) {
          const label = make('label', serviceTitle, messages);
          const input = make('textarea', '', label);
          input.name = 'service-message-' + slug;
          input.maxLength = 500;
          input.rows = 2;
        }
      }
      if (title === 'Formulário de contato') {
        make('small', state.notification_configured
          ? 'O envio de notificações depende do provedor configurado. Em branco, usa o destinatário do servidor.'
          : 'O formulário registra solicitações. O envio por e-mail depende da configuração do provedor.', card);
      }
      const prefix = fields[0][0].replace(/_enabled$/, '');
      if (Object.hasOwn(formChannelFields, prefix)) {
        const options = make('details', '', card);
        make('summary', 'Rótulos, visibilidade e obrigatoriedade dos campos', options);
        for (const [key, label, required] of formChannelFields[prefix]) {
          const caption = make('input', '', make('label', 'Rótulo de ' + label, options));
          caption.name = prefix + '-label-' + key;
          caption.placeholder = label;
          caption.maxLength = 100;
          if (required) make('small', 'Campo necessário para receber e responder à solicitação.', options);
          else {
            const check = make('input', '', make('label', 'Exigir ' + label, options));
            check.type = 'checkbox';
            check.name = prefix + '-require-' + key;
            const hide = make('input', '', make('label', 'Ocultar ' + label, options));
            hide.type = 'checkbox';
            hide.name = prefix + '-hide-' + key;
            hide.addEventListener('input', () => { if (hide.checked) check.checked = false; });
            check.addEventListener('input', () => { if (check.checked) hide.checked = false; });
          }
        }
      }
    }
    const recovered = readLocal('channels');
    const legacyLocal = recoverOldChannels(readLocal('contact'));
    syncChannelForm(state, recovered || legacyLocal);
    status.textContent = recovered || legacyLocal ? 'Edição recuperada neste navegador.'
      : state.draft ? 'Rascunho salvo. O site continua usando a publicação vigente.' : 'Configuração pública carregada.';
    contactForm.inert = false;
  } catch (error) {
    status.textContent = error.message;
    contactForm.inert = false;
    for (const button of contactForm.querySelectorAll('button')) button.disabled = true;
    return;
  }
  contactForm.addEventListener('input', () => {
    showChannelStates();
    try {
      if (!readLocal('channels')) {
        localStorage.setItem(storagePrefix + 'channels:revision', JSON.stringify(channelState.state?.revision || 'new'));
      }
      localStorage.setItem(storagePrefix + 'channels', JSON.stringify(channelSnapshot()));
    } catch {}
    status.textContent = 'Edição local. Salve o rascunho para conferir na prévia.';
  });
  async function save(publish) {
    if (contactForm.inert || !contactForm.reportValidity()) return;
    const settings = channelSnapshot();
    contactForm.inert = true;
    try {
      if (publish && !await reviewPublication('settings:commercial', {
        ...settings, form_recipient: settings.form_recipient ? '•••' : '',
        booking_recipient: settings.booking_recipient ? '•••' : '',
      })) return;
      const revision = (readLocal('channels') && readLocal('channels:revision')) || channelState.state?.revision || 'new';
      syncChannelForm(await adminRequest('site/admin/channels', 'PUT', { settings, publish },
        'application/json', { 'X-CMS-Revision': revision }));
      try {
        localStorage.removeItem(storagePrefix + 'channels');
        localStorage.removeItem(storagePrefix + 'channels:revision');
        localStorage.removeItem(storagePrefix + 'contact');
      } catch {}
      status.textContent = publish ? 'Canais publicados no site.' :
        'Rascunho salvo. O site continua usando a publicação vigente.';
      if (!previewPanel.hidden) refreshPreview();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      contactForm.inert = false;
    }
  }
  contactForm.addEventListener('submit', event => {
    event.preventDefault();
    save(false);
  });
  document.querySelector('#publish-channels').onclick = () => save(true);
  document.querySelector('#inspect-channels').onclick = () => {
    const destinations = contactDestinations({ channels: channelState.draft || channelState.published });
    const checked = channelState.draft || channelState.published;
    const list = document.querySelector('#channel-destinations');
    list.replaceChildren();
    make('li', 'WhatsApp · ' + (destinations.whatsapp || 'Desativado'), list);
    make('li', 'E-mail · ' + (destinations.email || 'Desativado'), list);
    make('li', 'Instagram · ' + (destinations.instagram || (checked.instagram_enabled ? 'Em breve' : 'Desativado')), list);
    make('li', 'Formulário · ' + (checked.form_enabled ? checked.form_destination : 'Desativado'), list);
    list.hidden = false;
    status.textContent = channelState.draft ? 'Destinos do rascunho salvo.' : 'Destinos da configuração publicada.';
  };
}
