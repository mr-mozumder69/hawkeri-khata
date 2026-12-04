// Shared UI helpers: safe HTML, delegated actions, toasts, bottom sheets, dialogs, theme.

import { t } from './i18n.js';
import { icon } from './icons.js';
import { html, str, esc, raw } from './html.js';

export { html, str, esc, raw };
export { icon, logo } from './icons.js';

/* ------------------------------------------------- delegated action scopes
 *
 * Views and sheets register named handlers in a "scope". Clicks / inputs carrying
 * data-act / data-input / data-change / data-submit are routed to the top-most scope
 * that knows the name, so re-rendering never needs to re-bind listeners.
 * ------------------------------------------------------------------------- */

const scopes = [];

export function pushScope() {
  const s = { handlers: {} };
  scopes.push(s);
  return s;
}
export function removeScope(scope) {
  const i = scopes.indexOf(scope);
  if (i >= 0) scopes.splice(i, 1);
}
export function on(scope, name, fn) {
  scope.handlers[name] = fn;
  return scope;
}

function findHandler(name) {
  for (let i = scopes.length - 1; i >= 0; i--) {
    const h = scopes[i].handlers[name];
    if (h) return h;
  }
  return null;
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-act]');
    if (!el || el.disabled) return;
    const h = findHandler(el.dataset.act);
    if (h) { e.preventDefault(); h(el, e); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest?.('[data-input]');
    if (!el) return;
    const h = findHandler(el.dataset.input);
    if (h) h(el, e);
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest?.('[data-change]');
    if (!el) return;
    const h = findHandler(el.dataset.change);
    if (h) h(el, e);
  });
  document.addEventListener('submit', (e) => {
    const el = e.target.closest?.('[data-submit]');
    if (!el) return;
    e.preventDefault();
    const h = findHandler(el.dataset.submit);
    if (h) h(el, e);
  });
}

/* ------------------------------------------------------------------ toast */

export function toast(message, type = 'ok', opts = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', type === 'err' ? 'alert' : 'status');
  el.innerHTML = str(html`${icon(type === 'err' ? 'alert' : 'check', 18)}<span>${message}</span>${opts.actionLabel ? html`<button type="button" class="toast-act">${opts.actionLabel}</button>` : ''}`);
  const dismiss = () => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 320);
  };
  if (opts.actionLabel && typeof opts.onAction === 'function') {
    el.querySelector('.toast-act')?.addEventListener('click', async () => {
      dismiss();
      await opts.onAction();
    });
  }
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const duration = opts.ms || (opts.actionLabel ? 5000 : type === 'err' ? 3600 : 2600);
  setTimeout(dismiss, duration);
}

/* ----------------------------------------------------------- bottom sheet */

const sheets = [];

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].close();
  });
}

/**
 * Open a bottom sheet (a centred dialog on wide screens).
 * body / footer accept html`` objects. Returns { el, scope, close }.
 */
export function openSheet({ title = '', body = '', footer = '', size = '', onClose } = {}) {
  const root = document.getElementById('sheet-root');
  const scope = pushScope();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = str(html`
    <div class="sheet-backdrop" data-act="close"></div>
    <div class="sheet ${size}" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h3>${title}</h3>
        <button type="button" class="icon-btn sm" data-act="close" aria-label="${t('close')}">${icon('x', 20)}</button>
      </div>
      <div class="sheet-body">${body}</div>
      ${footer ? html`<div class="sheet-foot">${footer}</div>` : ''}
    </div>`);
  root.appendChild(wrap);
  document.body.classList.add('sheet-open');

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.classList.remove('open');
    removeScope(scope);
    sheets.splice(sheets.indexOf(api), 1);
    if (!sheets.length) document.body.classList.remove('sheet-open');
    setTimeout(() => wrap.remove(), 300);
    onClose && onClose();
  };
  const api = { el: wrap, scope, close };
  sheets.push(api);

  on(scope, 'close', close);
  requestAnimationFrame(() => wrap.classList.add('open'));
  setTimeout(() => {
    if (matchMedia('(pointer: fine)').matches) {
      const f = wrap.querySelector('[data-autofocus]') || wrap.querySelector('.sheet-body input:not([type=hidden])');
      f && f.focus();
    }
  }, 80);
  return api;
}

/** Yes/no confirmation. Resolves true only when the user confirms. */
export function confirmDialog({ title, text = '', yes = t('yes'), no = t('no'), danger = true }) {
  return new Promise((resolve) => {
    let result = false;
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    const s = openSheet({
      size: 'dialog',
      title,
      body: html`<p class="dialog-text">${text}</p>`,
      footer: html`
        <div class="dialog-actions">
          <button type="button" class="btn ghost" data-act="no">${no}</button>
          <button type="button" class="btn ${danger ? 'danger' : 'primary'}" data-act="yes" data-autofocus>${yes}</button>
        </div>`,
      onClose: () => finish(result),
    });
    on(s.scope, 'yes', () => { result = true; s.close(); });
    on(s.scope, 'no', () => s.close());
  });
}

/* ------------------------------------------------------------------ theme */

let themePref = 'system';

export function applyTheme(theme = themePref) {
  themePref = theme;
  const dark = theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0A1110' : '#0E7C6B';
}
if (typeof matchMedia !== 'undefined') {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
}

/* ------------------------------------------------------------- UI pieces */

const AVATAR_COLORS = [
  ['#DDF3EC', '#0B6B5C'], ['#FDEFC8', '#9A5B00'], ['#FCE3EC', '#B4235E'], ['#E3E8FF', '#3B45B8'],
  ['#DDF5DA', '#2F7A32'], ['#FFE6D5', '#B5470C'], ['#EEE4FF', '#6B35C2'], ['#D7F0FA', '#0B6A8C'],
];

export function avatar(name, cls = '') {
  const s = String(name || '?').trim() || '?';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const [bg, fg] = AVATAR_COLORS[h % AVATAR_COLORS.length];
  return html`<span class="avatar ${cls}" style="--av-bg:${bg};--av-fg:${fg}" aria-hidden="true">${[...s][0]}</span>`;
}

export function emptyState({ ico = 'inbox', title, text = '', action = '' }) {
  return html`
    <div class="empty">
      <div class="empty-ico">${icon(ico, 28)}</div>
      <h3>${title}</h3>
      ${text ? html`<p>${text}</p>` : ''}
      ${action}
    </div>`;
}

export function notFound() {
  return html`
    <div class="empty">
      <div class="empty-ico">${icon('search', 28)}</div>
      <h3>${t('not_found')}</h3>
      <button type="button" class="btn tonal" data-act="go-home">${t('go_back')}</button>
    </div>`;
}

/** Animate a number from 0 to `to`. Falls back to the static text for reduced motion. */
export function countUp(el, to, format, ms = 750) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min(1, Math.max(0, (now - start) / ms));
    const v = to * (1 - Math.pow(1 - p, 3));
    el.textContent = format(p < 1 ? Math.round(v) : v); // no fractions while counting
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Trigger a browser download. */
export function download(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

