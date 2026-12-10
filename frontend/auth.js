(() => {
  const SUPABASE_URL = 'https://cprluwubsbishqwexlso.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_N7kpNIs0MDJ_6iakg9nEPA_XABGbK7K';
  let currentUser = null;
  let currentProfile = null;
  let isAdmin = false;
  const canManage = book => Boolean(currentUser && (isAdmin || book.owner_user_id === currentUser.id));
  const form = document.querySelector('#book-form');
  const input = document.querySelector('#title');
  const ownerInput = document.querySelector('#owner-name');
  const telegramInput = document.querySelector('#telegram-url');
  const priceInput = document.querySelector('#price');
  const loanInput = document.querySelector('#loan-term');
  const districtInput = document.querySelector('#district');
  const customDistrictInput = document.querySelector('#custom-district');
  const customDistrictField = document.querySelector('#custom-district-field');
  const districtLabels = new Map([...districtInput.options].filter(option => option.value && option.value !== '__other').map(option => [option.value, option.textContent.split(' (')[0]]));
  const profileStorageKey = () => 'pereplet-owner-profile:' + (currentUser?.id || 'signed-out');
  function readProfile() {
    try {
      const value = JSON.parse(localStorage.getItem(profileStorageKey()) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch { return {}; }
  }
  function setDistrict(value) {
    const district = typeof value === 'string' ? value : '';
    districtInput.value = districtLabels.has(district) ? district : district ? '__other' : '';
    customDistrictInput.value = districtLabels.has(district) ? '' : district;
    customDistrictField.hidden = districtInput.value !== '__other';
    customDistrictInput.required = !customDistrictField.hidden;
  }
  function selectedDistrict() {
    return districtInput.value === '__other' ? customDistrictInput.value.trim() : districtInput.value;
  }
  districtInput.addEventListener('change', () => {
    customDistrictField.hidden = districtInput.value !== '__other';
    customDistrictInput.required = !customDistrictField.hidden;
    if (!customDistrictField.hidden) customDistrictInput.focus();
  });
  const backButton = document.querySelector('#back-add');
  const dialogTitle = document.querySelector('#dialog-title');
  let currentStep = 'title';
  let editingId = null;
  let draftId = null;
  function readLegacyClaims() {
    try {
      const keys = JSON.parse(localStorage.getItem('pereplet-book-edit-keys') || '{}');
      if (!keys || typeof keys !== 'object' || Array.isArray(keys)) return [];
      return Object.entries(keys).filter(([id, key]) => /^[0-9a-f-]{36}$/i.test(id) && /^[0-9a-f]{64}$/.test(key)).map(([id, key]) => ({id, key}));
    } catch { return []; }
  }
  function newBookId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }
  const languageLabels = { ru: 'русский', en: 'английский', pt: 'португальский' };
  const getLanguage = () => form.querySelector('input[name="language"]:checked')?.value || '';
  const getOfferType = () => form.querySelector('input[name="offer_type"]:checked')?.value || '';
  const button = document.querySelector('#add');
  const message = document.querySelector('#message');
  const formMessage = document.querySelector('#form-message');
  const dialog = document.querySelector('#add-dialog');
  const openButton = document.querySelector('#open-add');
  const cancelButton = document.querySelector('#cancel-add');
  const list = document.querySelector('#books');
  const empty = document.querySelector('#empty');
  const count = document.querySelector('#count');
  const deleteDialog = document.querySelector('#delete-dialog');
  const deleteTitle = document.querySelector('#delete-book-title');
  const deleteMessage = document.querySelector('#delete-message');
  const cancelDelete = document.querySelector('#cancel-delete');
  const confirmDelete = document.querySelector('#confirm-delete');
  const fields = 'id,title,created_at,available,deleted_at,offer_type,owner_name,telegram_url,price,loan_term,district,language,owner_user_id';
  const books = new Map();
  const revisions = new Map();
  const pending = new Set();
  let saving = false;
  let deleting = false;
  let deleteId = null;
  function notify(text, error = false, target = message) {
    target.textContent = text;
    target.classList.toggle('error', error);
  }
  function receiveBook(book) {
    revisions.set(book.id, (revisions.get(book.id) || 0) + 1);
    if (book.deleted_at) books.delete(book.id);
    else books.set(book.id, book);
  }
  openButton.addEventListener('click', () => {
    if (!currentUser) return;
    editingId = null;
    draftId = newBookId();
    form.reset();
    const profile = readProfile();
    ownerInput.value = typeof profile.owner_name === 'string' ? profile.owner_name.slice(0, 120) : (currentProfile?.display_name || '');
    telegramInput.value = typeof profile.telegram_url === 'string' ? profile.telegram_url.slice(0, 300) : (currentProfile?.username ? 'https://t.me/' + currentProfile.username : '');
    setDistrict(typeof profile.district === 'string' ? profile.district.slice(0, 120) : '');
    notify('', false, formMessage);
    showStep('title', false);
    dialog.showModal();
    input.focus();
  });
  function normalizeTelegram(value) {
    let text = value.trim();
    if (text.startsWith('@')) text = 'https://t.me/' + text.slice(1);
    if (/^(t\.me|telegram\.me)\//i.test(text)) text = 'https://' + text;
    try {
      const url = new URL(text);
      if (url.protocol !== 'https:' || !['t.me', 'telegram.me'].includes(url.hostname.toLowerCase()) || url.username || url.password || url.port || !/^\/[a-z0-9_]+\/?$/i.test(url.pathname)) return null;
      return url.href;
    } catch { return null; }
  }
  function showStep(step, focus = true) {
    currentStep = step;
    const headings = { title: editingId ? 'редактировать книгу' : 'добавить книгу', language: 'на каком языке книга?', name: 'меня зовут', telegram: 'ссылка на мой telegram', terms: 'условия', price: 'укажите стоимость в реалах', loan: 'укажите срок', district: 'район' };
    form.querySelectorAll('[data-step]').forEach(panel => { panel.hidden = panel.dataset.step !== step; });
    dialogTitle.textContent = headings[step].charAt(0).toUpperCase() + headings[step].slice(1);
    backButton.hidden = step === 'title';
    button.textContent = step === 'title' ? (editingId ? 'далее' : 'добавить') : step === 'district' ? 'сохранить' : 'далее';
    notify('', false, formMessage);
    if (focus && dialog.open && step === 'district') districtInput.focus();
    else if (focus && dialog.open) form.querySelector('[data-step="' + step + '"] input:not([hidden]), [data-step="' + step + '"] select')?.focus();
  }
  function validateStep(step) {
    const inputs = { title: input, name: ownerInput, telegram: telegramInput, price: priceInput, loan: loanInput };
    if (step === 'language') {
      if (languageLabels[getLanguage()]) return true;
      notify('выберите язык книги.', true, formMessage);
      form.querySelector('input[name="language"]').focus();
      return false;
    }
    if (step === 'district') {
      if (!districtInput.value) {
        notify('выберите район.', true, formMessage);
        districtInput.focus();
        return false;
      }
      if (districtInput.value === '__other' && !customDistrictInput.value.trim()) {
        notify('введите название района.', true, formMessage);
        customDistrictInput.focus();
        return false;
      }
      return districtInput.reportValidity() && (districtInput.value !== '__other' || customDistrictInput.reportValidity());
    }
    if (step === 'terms') {
      if (getOfferType()) return true;
      notify('выберите один вариант: отдам, продам или одолжу.', true, formMessage);
      form.querySelector('input[name="offer_type"]').focus();
      return false;
    }
    const field = inputs[step];
    if (!field.value.trim()) {
      notify('пожалуйста, заполните это поле.', true, formMessage);
      field.focus();
      return false;
    }
    if (step === 'telegram' && !normalizeTelegram(field.value)) {
      notify('укажите ссылку вида https://t.me/username или @username.', true, formMessage);
      field.focus();
      return false;
    }
    return field.reportValidity();
  }
  backButton.addEventListener('click', () => {
    const previous = { language: 'title', name: 'language', telegram: 'name', terms: 'telegram', price: 'terms', loan: 'terms', district: getOfferType() === 'продам' ? 'price' : getOfferType() === 'одолжу' ? 'loan' : 'terms' };
    if (!saving) showStep(previous[currentStep] || 'title');
  });
  form.querySelectorAll('input[name="offer_type"]').forEach(radio => radio.addEventListener('change', () => {
    if (radio.value === 'продам') showStep('price');
    else if (radio.value === 'одолжу') showStep('loan');
    else showStep('terms', false);
  }));
  // Close only when the gesture starts and ends outside the dialog.
  // Clicking its padding or dragging from a field must keep it open.
  function isOutsideDialog(event) {
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom;
  }
  let startedOutsideDialog = false;
  dialog.addEventListener('pointerdown', event => {
    startedOutsideDialog = event.target === dialog && isOutsideDialog(event);
  });
  dialog.addEventListener('click', event => {
    if (!saving && startedOutsideDialog && event.target === dialog && isOutsideDialog(event)) dialog.close();
    startedOutsideDialog = false;
  });
  cancelButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  cancelDelete.addEventListener('click', () => deleteDialog.close());
  deleteDialog.addEventListener('cancel', event => { if (deleting) event.preventDefault(); });
  function formatPrice(value) {
    const text = String(value).trim();
    // Do not convert older amounts that explicitly use another currency.
    if (/[€£₽]|\b(?:USD|EUR)\b/i.test(text)) return text;
    const amount = text.replace(/^R\$\s*/i, '').replace(/\s*(?:R\$|BRL|reais|real|реалов|реала|реал)$/i, '').trim();
    if (!amount) return '';
    const numeric = Number(amount.replace(/\s/g, '').replace(',', '.'));
    let currency = 'реалов';
    if (Number.isFinite(numeric)) {
      if (!Number.isInteger(numeric)) currency = 'реала';
      else if (numeric % 100 < 11 || numeric % 100 > 14) {
        if (numeric % 10 === 1) currency = 'реал';
        else if (numeric % 10 >= 2 && numeric % 10 <= 4) currency = 'реала';
      }
    }
    return amount + ' ' + currency;
  }
  function render() {
    const fragment = document.createDocumentFragment();
    [...books.values()].sort((a, b) => Number(b.available) - Number(a.available) || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)).forEach((book, index) => {
      const item = document.createElement('li');
      item.className = 'book-card';
      item.dataset.bookId = book.id;
      item.classList.toggle('unavailable', !book.available);
      const number = document.createElement('span');
      number.className = 'catalog-number';
      number.textContent = '№ ' + String(index + 1).padStart(3, '0');
      const cell = document.createElement('h3');
      cell.className = 'book-title';
      cell.textContent = book.title;
      cell.id = 'book-title-' + book.id;
      item.setAttribute('aria-labelledby', cell.id);
      const language = document.createElement('p');
      language.className = 'book-language';
      language.textContent = languageLabels[book.language] || 'язык не указан';
      const owner = document.createElement('div');
      owner.className = 'card-owner';
      const ownerLabel = document.createElement('span');
      ownerLabel.className = 'owner-label';
      ownerLabel.textContent = 'написать владельцу:';
      owner.append(ownerLabel);
      const telegramUrl = normalizeTelegram(book.telegram_url || '');
      const writeButton = document.createElement(telegramUrl ? 'a' : 'button');
      if (telegramUrl) {
        writeButton.href = telegramUrl;
        writeButton.target = '_blank';
        writeButton.rel = 'noopener noreferrer';
      } else {
        writeButton.type = 'button';
        writeButton.addEventListener('click', () => notify('контакт владельца книги «' + book.title + '» пока не указан.'));
      }
      writeButton.className = 'write-button';
      writeButton.textContent = book.owner_name || '—';
      writeButton.setAttribute('aria-label', 'написать владельцу книги «' + book.title + '»');
      if (book.owner_name || telegramUrl) owner.append(writeButton);
      else owner.append(document.createTextNode('—'));
      const termsGroup = document.createElement('div');
      const termsLabel = document.createElement('dt');
      termsLabel.textContent = 'условия';
      const terms = document.createElement('dd');
      terms.textContent = book.offer_type || '—';
      const detail = book.offer_type === 'продам' ? book.price : book.offer_type === 'одолжу' ? book.loan_term : null;
      if (detail) {
        terms.textContent = book.offer_type === 'одолжу'
          ? 'одолжу ' + (/^на\s/i.test(detail.trim()) ? detail.trim() : 'на ' + detail.trim())
          : 'продам за ' + formatPrice(detail);
      }
      termsGroup.append(termsLabel, terms);
      const districtGroup = document.createElement('div');
      const districtLabel = document.createElement('dt');
      districtLabel.textContent = 'район';
      const districtCell = document.createElement('dd');
      districtCell.textContent = districtLabels.get(book.district) || book.district || '—';
      districtGroup.append(districtLabel, districtCell);
      const availability = document.createElement('div');
      const manageable = canManage(book);
      const statusButton = document.createElement(manageable ? 'button' : 'span');
      if (manageable) statusButton.type = 'button';
      else statusButton.classList.add('read-only');
      statusButton.className = manageable ? 'status-button' : 'status-button read-only';
      statusButton.dataset.bookId = book.id;
      statusButton.textContent = book.available ? 'доступно' : 'недоступно';
      statusButton.dataset.available = String(book.available);
      if (manageable) statusButton.setAttribute('aria-pressed', String(book.available));
      statusButton.setAttribute('aria-label', 'доступность книги «' + book.title + '»: ' + statusButton.textContent);
      if (manageable) statusButton.disabled = pending.has(book.id);
      if (manageable) statusButton.addEventListener('click', () => toggleAvailability(book.id, statusButton));
      availability.append(statusButton);
      const removal = document.createElement('div');
      const actions = document.createElement('div');
      actions.className = 'card-actions';
      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'edit-button';
      editButton.setAttribute('aria-label', 'редактировать книгу «' + book.title + '»');
      editButton.title = 'редактировать книгу';
      editButton.disabled = pending.has(book.id);
      editButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/></svg>';
      editButton.addEventListener('click', () => {
        if (!canManage(book)) return;
        editingId = book.id;
        draftId = book.id;
        form.reset();
        input.value = book.title;
        ownerInput.value = book.owner_name || '';
        telegramInput.value = book.telegram_url || '';
        priceInput.value = book.price || '';
        loanInput.value = (book.loan_term || '').replace(/^на\s+/i, '');
        setDistrict(book.district || '');
        form.querySelectorAll('input[name="language"]').forEach(radio => { radio.checked = radio.value === book.language; });
        form.querySelectorAll('input[name="offer_type"]').forEach(radio => { radio.checked = radio.value === book.offer_type; });
        showStep('title', false);
        dialog.showModal();
        input.focus();
      });
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'delete-button';
      removeButton.setAttribute('aria-label', 'удалить книгу «' + book.title + '»');
      removeButton.title = 'удалить книгу';
      removeButton.disabled = pending.has(book.id);
      removeButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';
      removeButton.addEventListener('click', () => {
        if (!canManage(book)) return;
        deleteId = book.id;
        deleteTitle.textContent = book.title;
        notify('', false, deleteMessage);
        deleteDialog.showModal();
      });
      if (manageable) actions.append(editButton, removeButton);
      removal.hidden = !manageable;
      removal.append(actions);
      const top = document.createElement('div');
      top.className = 'card-top';
      top.append(number, availability);
      const details = document.createElement('dl');
      details.className = 'card-details';
      details.append(termsGroup, districtGroup);
      const footer = document.createElement('div');
      footer.className = 'card-footer';
      footer.append(owner, removal);
      item.append(top, cell, language, details, footer);
      fragment.append(item);
    });
    list.replaceChildren(fragment);
    count.textContent = '(' + books.size + ')';
    empty.hidden = books.size > 0;
    empty.textContent = 'пока здесь пусто. добавьте первую книгу.';
  }
  if (!window.supabase) {
    document.querySelector('#auth-message').textContent = 'Could not load sign-in. Please refresh the page.';
    empty.textContent = 'не удалось загрузить приложение. обновите страницу.';
    return;
  }
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'pereplet-telegram-auth' }
  });
  let loadVersion = 0;
  async function loadBooks() {
    if (!currentUser) return;
    const version = ++loadVersion;
    const startRevisions = new Map(revisions);
    const { data, error } = await client.from('книги').select(fields).is('deleted_at', null).order('created_at', { ascending: true });
    if (version !== loadVersion) return;
    if (error) {
      if (!books.size) empty.textContent = 'не удалось загрузить книги. проверьте подключение к интернету.';
      notify('ошибка загрузки списка. попробуйте обновить страницу.', true);
      return;
    }
    // A delayed snapshot must not overwrite newer Realtime events or local responses.
    const returned = new Set(data.map(book => book.id));
    for (const id of books.keys()) {
      if (!returned.has(id) && (revisions.get(id) || 0) === (startRevisions.get(id) || 0)) books.delete(id);
    }
    data.forEach(book => {
      if ((revisions.get(book.id) || 0) === (startRevisions.get(book.id) || 0)) books.set(book.id, book);
    });
    render();
  }
  async function toggleAvailability(id, sourceButton) {
    const book = books.get(id);
    if (!book || !canManage(book) || pending.has(id)) return;
    pending.add(id);
    render();
    try {
      const { data, error } = await client.from('книги').update({ available: !book.available }).eq('id', id).is('deleted_at', null).select(fields).single();
      if (error) throw error;
      receiveBook(data);
      notify('');
    } catch (error) {
      notify('не удалось изменить доступность. попробуйте ещё раз.', true);
    } finally {
      pending.delete(id);
      render();
      // Rows move when availability changes; return keyboard focus to the same book.
      const status = [...list.querySelectorAll('.status-button')].find(node => node.dataset.bookId === id);
      if (sourceButton && status) status.focus({ preventScroll: true });
    }
  }
  confirmDelete.addEventListener('click', async () => {
    if (deleting || !deleteId || !canManage(books.get(deleteId) || {})) return;
    const id = deleteId;
    deleting = true;
    pending.add(id);
    confirmDelete.disabled = cancelDelete.disabled = true;
    confirmDelete.textContent = 'удаляем…';
    notify('', false, deleteMessage);
    render();
    try {
      const { data, error } = await client.from('книги').update({ deleted_at: new Date().toISOString() }).eq('id', id).is('deleted_at', null).select(fields).maybeSingle();
      if (error) throw error;
      if (data) receiveBook(data);
      else {
        // Another open tab may already have removed the same book.
        revisions.set(id, (revisions.get(id) || 0) + 1);
        books.delete(id);
      }
      render();
      deleteDialog.close();
      openButton.focus();
      notify('');
    } catch (error) {
      notify('не удалось удалить книгу. попробуйте ещё раз.', true, deleteMessage);
    } finally {
      deleting = false;
      pending.delete(id);
      confirmDelete.disabled = cancelDelete.disabled = false;
      confirmDelete.textContent = 'удалить';
      render();
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser || saving || !validateStep(currentStep)) return;
    if (editingId && !canManage(books.get(editingId) || {})) return;
    const next = { title: 'language', language: 'name', name: 'telegram', telegram: 'terms', price: 'district', loan: 'district' };
    if (next[currentStep]) { showStep(next[currentStep]); return; }
    const offer_type = getOfferType();
    if (currentStep === 'terms') {
      showStep(offer_type === 'продам' ? 'price' : offer_type === 'одолжу' ? 'loan' : 'district');
      return;
    }
    const record = {
      title: input.value.trim(),
      language: getLanguage(),
      owner_name: ownerInput.value.trim(),
      telegram_url: normalizeTelegram(telegramInput.value),
      offer_type,
      price: offer_type === 'продам' ? priceInput.value.trim() : null,
      loan_term: offer_type === 'одолжу' ? loanInput.value.trim() : null,
      district: selectedDistrict()
    };
    const savedId = editingId || draftId || newBookId();
    const wasEditing = Boolean(editingId);
    saving = true;
    button.disabled = cancelButton.disabled = backButton.disabled = true;
    form.querySelectorAll('input, select').forEach(field => { field.disabled = true; });
    button.textContent = 'сохраняем…';
    notify('', false, formMessage);
    try {
      const { data, error } = await client.rpc('save_bookshelf_book_for_user', {
        p_id: savedId,
        p_title: record.title, p_owner_name: record.owner_name,
        p_telegram_url: record.telegram_url, p_offer_type: record.offer_type,
        p_price: record.price, p_loan_term: record.loan_term, p_district: record.district, p_language: record.language
      }).select(fields).single();
      if (error) throw error;
      receiveBook(data);
      render();
      try {
        localStorage.setItem(profileStorageKey(), JSON.stringify({ owner_name: record.owner_name, telegram_url: record.telegram_url, district: record.district }));
      } catch { /* Saving the book succeeded even if remembering the profile did not. */ }
      dialog.close();
      form.reset();
      notify('');
    } catch (error) {
      notify(wasEditing ? 'не удалось сохранить изменения. проверьте соединение и доступ к редактированию.' : 'не удалось добавить книгу. проверьте соединение и попробуйте ещё раз.', true, formMessage);
    } finally {
      saving = false;
      button.disabled = cancelButton.disabled = backButton.disabled = false;
      form.querySelectorAll('input, select').forEach(field => { field.disabled = false; });
      const savedMessage = formMessage.textContent;
      const wasError = formMessage.classList.contains('error');
      showStep(currentStep, false);
      notify(savedMessage, wasError, formMessage);
    }
  });
  const authScreen = document.querySelector('#auth-screen');
  const appScreen = document.querySelector('#app-screen');
  const loginStart = document.querySelector('#login-start');
  const loginForm = document.querySelector('#login-form');
  const loginDetails = document.querySelector('#login-details');
  const loginCode = document.querySelector('#login-code');
  const loginVerify = document.querySelector('#login-verify');
  const authMessage = document.querySelector('#auth-message');
  const botLink = document.querySelector('#bot-link');
  let loginChallenge = null;
  let authVersion = 0;
  const authEndpoint = SUPABASE_URL + '/functions/v1/telegram-auth';
  function authNotice(text, error = false) {
    authMessage.textContent = text;
    authMessage.classList.toggle('error', error);
  }
  async function loginRequest(action, body) {
    const response = await fetch(authEndpoint + '?action=' + action, {
      method: 'POST', headers: {'Content-Type':'application/json', apikey: SUPABASE_KEY},
      body: JSON.stringify(body || {})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Вход пока недоступен. Попробуйте позже.');
    return result;
  }
  loginStart.addEventListener('click', async () => {
    loginStart.disabled = true;
    authNotice('Подготавливаем вход…');
    try {
      const result = await loginRequest('start');
      const url = new URL(result.bot_url);
      if (url.protocol !== 'https:' || url.hostname !== 't.me') throw new Error('Вход временно недоступен.');
      loginChallenge = {id: result.id, secret: result.secret};
      botLink.href = url.href;
      loginDetails.hidden = false;
      loginCode.value = '';
      loginStart.textContent = 'Получить новый код';
      authNotice('Откройте бота в Telegram и нажмите «Старт», чтобы получить код.');
    } catch (error) {
      authNotice(error.message === 'Failed to fetch' ? 'Вход пока недоступен. Попробуйте позже.' : error.message, true);
    } finally { loginStart.disabled = false; }
  });
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!loginChallenge || !/^\d{6}$/.test(loginCode.value.trim())) return;
    loginVerify.disabled = true;
    loginStart.disabled = true;
    authNotice('Проверяем код…');
    try {
      const result = await loginRequest('verify', {...loginChallenge, code: loginCode.value.trim()});
      const {data, error} = await client.auth.verifyOtp({token_hash: result.token_hash, type:'magiclink'});
      if (error || !data.session) throw new Error('Не удалось войти. Запросите новый код.');
      loginChallenge = null;
      loginCode.value = '';
      await applySession(data.session);
    } catch (error) { authNotice(error.message, true); }
    finally { loginVerify.disabled = false; loginStart.disabled = false; }
  });
  document.querySelector('#sign-out').addEventListener('click', async () => {
    const {error} = await client.auth.signOut({scope:'local'});
    if (error) notify('не удалось выйти. попробуйте ещё раз.', true);
  });
  async function applySession(session) {
    if (session && session.user.id === currentUser?.id) {
      await client.realtime.setAuth(session.access_token);
      return;
    }
    const version = ++authVersion;
    currentUser = null;
    currentProfile = null;
    isAdmin = false;
    ++loadVersion;
    if (realtimeChannel) { await client.removeChannel(realtimeChannel); realtimeChannel = null; }
    books.clear();
    revisions.clear();
    render();
    appScreen.hidden = true;
    authScreen.hidden = false;
    if (dialog.open) dialog.close();
    if (deleteDialog.open) deleteDialog.close();
    if (!session) {
      loginDetails.hidden = true;
      loginChallenge = null;
      loginCode.value = '';
      authNotice('');
      return;
    }
    authNotice('Открываем книги…');
    const [profileResult, adminResult] = await Promise.all([
      client.from('bookshelf_profiles').select('user_id,username,display_name').eq('user_id',session.user.id).single(),
      client.rpc('bookshelf_is_admin')
    ]);
    if (version !== authVersion) return;
    if (profileResult.error || adminResult.error || !profileResult.data) {
      authNotice('Не удалось открыть книги. Войдите ещё раз.', true);
      await client.auth.signOut({scope:'local'});
      return;
    }
    currentUser = session.user;
    currentProfile = profileResult.data;
    isAdmin = adminResult.data === true;
    const legacyClaims = readLegacyClaims();
    for (let i=0; i<legacyClaims.length; i+=50) {
      await client.rpc('claim_bookshelf_books',{p_claims:legacyClaims.slice(i,i+50)});
      if (version !== authVersion) return;
    }
    document.querySelector('#account-name').textContent = currentProfile.display_name;
    document.querySelector('#account-role').textContent = isAdmin ? 'администратор' : '';
    authScreen.hidden = true;
    appScreen.hidden = false;
    authNotice('');
    await client.realtime.setAuth(session.access_token);
    subscribeBooks();
    await loadBooks();
  }
  async function initializeTelegramAuth() {
    loginStart.disabled = false;
    client.auth.onAuthStateChange((_event, session) => { setTimeout(() => { applySession(session).catch(() => authNotice('Не удалось открыть книги. Попробуйте войти ещё раз.',true)); }, 0); });
    const {data} = await client.auth.getSession();
    await applySession(data.session);
  }
  let realtimeChannel = null;
  function subscribeBooks() {
    if (!currentUser) return;
    realtimeChannel = client.channel('bookshelf-books-' + currentUser.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'книги' }, payload => {
      if (payload.eventType === 'DELETE') {
        revisions.set(payload.old.id, (revisions.get(payload.old.id) || 0) + 1);
        books.delete(payload.old.id);
      } else receiveBook(payload.new);
      render();
    })
    .subscribe(status => {
      if (status === 'SUBSCRIBED') {
        loadBooks();
      }
    });
  }
  window.addEventListener('online', loadBooks);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadBooks(); });
  button.disabled = false;
  initializeTelegramAuth();
})();
