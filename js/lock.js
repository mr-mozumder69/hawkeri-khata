// PIN lock: the lock screen, plus the sheets for turning the PIN on and off.

import { state, saveSettings, clearData } from './db.js';
import { t, digits, toAscii } from './i18n.js';
import { html, str, icon, logo, pushScope, removeScope, on, toast, confirmDialog, openSheet } from './ui.js';
import { refresh } from './router.js';

export async function hashPin(pin) {
  const text = 'hawkeri-khata:' + pin;
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // crypto.subtle needs a secure context; fall back to a simple hash.
    let h = 2166136261;
    for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return 'x' + (h >>> 0).toString(16);
  }
}

let locked = false;
export const isLocked = () => locked;

export function showLock() {
  if (locked || !state.settings.pin) return;
  locked = true;
  const root = document.getElementById('lock-root');
  const scope = pushScope();
  let pin = '';
  let error = false;

  const draw = () => {
    root.innerHTML = str(html`
      <div class="lock">
        <div class="lock-card">
          <div class="lock-logo">${logo(60)}</div>
          <h2>${t('app_name')}</h2>
          <p class="${error ? 'danger' : ''}">${error ? t('pin_wrong') : t('pin_enter')}</p>
          <div class="pin-dots ${error ? 'shake' : ''}">${[0, 1, 2, 3].map((i) => html`<i class="${i < pin.length ? 'on' : ''}"></i>`)}</div>
          <div class="keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => html`<button type="button" data-act="k" data-k="${n}">${digits(n)}</button>`)}
            <span></span>
            <button type="button" data-act="k" data-k="0">${digits(0)}</button>
            <button type="button" class="key-del" data-act="del" aria-label="delete">${icon('arrow-left', 22)}</button>
          </div>
          <button type="button" class="link" data-act="forgot">${t('pin_forgot')}</button>
        </div>
      </div>`);
  };

  const onKey = (e) => {
    if (/^[0-9০-৯]$/.test(e.key)) press(toAscii(e.key));
    else if (e.key === 'Backspace') { pin = pin.slice(0, -1); error = false; draw(); }
  };

  const unlock = () => {
    locked = false;
    removeScope(scope);
    document.removeEventListener('keydown', onKey);
    root.innerHTML = '';
    document.body.classList.remove('locked');
  };

  const press = async (k) => {
    if (pin.length >= 4) return;
    pin += k;
    if (pin.length < 4) return draw();
    if ((await hashPin(pin)) === state.settings.pin) return unlock();
    error = true;
    draw();
    setTimeout(() => { pin = ''; error = false; draw(); }, 720);
  };

  on(scope, 'k', (el) => press(el.dataset.k));
  on(scope, 'del', () => { pin = pin.slice(0, -1); error = false; draw(); });
  on(scope, 'forgot', async () => {
    const ok = await confirmDialog({ title: t('pin_forgot'), text: t('pin_forgot_warn'), yes: t('clear_data') });
    if (!ok) return;
    await clearData();
    await saveSettings({ pin: null });
    unlock();
    toast(t('data_cleared'));
    refresh();
  });

  document.addEventListener('keydown', onKey);
  document.body.classList.add('locked');
  draw();
}

const pinField = (label, name, autofocus) => html`
  <label class="field">
    <span class="field-label">${label}</span>
    <input class="input pin-input" name="${name}" type="password" inputmode="numeric" maxlength="4" autocomplete="off" ${autofocus ? 'data-autofocus' : ''} placeholder="••••">
  </label>`;

/** Ask for a new PIN twice and save it. */
export function openPinSetup({ onDone } = {}) {
  const s = openSheet({
    title: t('pin_lock'),
    body: html`<form class="form" data-submit="save" autocomplete="off">${pinField(t('pin_new'), 'p1', true)}${pinField(t('pin_confirm'), 'p2')}</form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${t('save')}</button>`,
  });
  on(s.scope, 'save', async () => {
    const p1 = toAscii(s.el.querySelector('[name=p1]').value.trim());
    const p2 = toAscii(s.el.querySelector('[name=p2]').value.trim());
    if (!/^\d{4}$/.test(p1)) return toast(t('pin_short'), 'err');
    if (p1 !== p2) return toast(t('pin_mismatch'), 'err');
    await saveSettings({ pin: await hashPin(p1) });
    s.close();
    toast(t('pin_saved'));
    onDone && onDone();
  });
  return s;
}

/** Ask for the current PIN and turn the lock off. */
export function openPinDisable({ onDone } = {}) {
  const s = openSheet({
    title: t('pin_off'),
    body: html`<form class="form" data-submit="save" autocomplete="off">${pinField(t('pin_current'), 'p1', true)}</form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${t('pin_off')}</button>`,
  });
  on(s.scope, 'save', async () => {
    const p1 = toAscii(s.el.querySelector('[name=p1]').value.trim());
    if ((await hashPin(p1)) !== state.settings.pin) return toast(t('pin_wrong'), 'err');
    await saveSettings({ pin: null });
    s.close();
    toast(t('pin_removed'));
    onDone && onDone();
  });
  return s;
}
