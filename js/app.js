// App shell: boot, navigation chrome, routing.

import { init, state } from './db.js';
import { t, setLang, greeting } from './i18n.js';
import { html, str, icon, logo, pushScope, removeScope, on, applyTheme } from './ui.js';
import { navigate, setRenderer, parseHash, refresh } from './router.js';
import { setNavRenderer } from './prefs.js';
import { showLock, isLocked } from './lock.js';
import { initSync } from './sync.js';
import HomeView from './views/home.js';
import IssueView from './views/issue.js';
import { SettleListView, SettleView } from './views/settle.js';
import ReceiptView from './views/receipt.js';
import StockView from './views/stock.js';
import { HawkersView, LedgerView } from './views/hawkers.js';
import ReportsView from './views/reports.js';
import SettingsView from './views/settings.js';

const ROUTES = [
  { re: /^\/home$/, view: HomeView, tab: 'home' },
  { re: /^\/issue$/, view: IssueView, tab: 'issue' },
  { re: /^\/issue\/([^/]+)$/, view: IssueView, tab: 'issue', keys: ['id'] },
  { re: /^\/settle$/, view: SettleListView, tab: 'home' },
  { re: /^\/settle\/([^/]+)$/, view: SettleView, tab: 'home', keys: ['id'] },
  { re: /^\/receipt\/([^/]+)$/, view: ReceiptView, tab: 'home', keys: ['id'] },
  { re: /^\/stock$/, view: StockView, tab: 'stock' },
  { re: /^\/stock\/([^/]+)$/, view: StockView, tab: 'stock', keys: ['tab'] },
  { re: /^\/hawkers$/, view: HawkersView, tab: 'hawkers' },
  { re: /^\/hawkers\/([^/]+)$/, view: LedgerView, tab: 'hawkers', keys: ['id'] },
  { re: /^\/reports$/, view: ReportsView, tab: 'reports' },
  { re: /^\/settings$/, view: SettingsView, tab: 'settings' },
];

const NAV = [
  { tab: 'home', href: '#/home', ico: 'home', label: 'nav_home' },
  { tab: 'stock', href: '#/stock', ico: 'layers', label: 'nav_stock' },
  { tab: 'issue', href: '#/issue', ico: 'plus', label: 'nav_issue', fab: true },
  { tab: 'hawkers', href: '#/hawkers', ico: 'users', label: 'nav_hawkers' },
  { tab: 'reports', href: '#/reports', ico: 'chart', label: 'nav_reports' },
];

let current = null; // { view, params, scope, tab }

const $ = (id) => document.getElementById(id);

function markActive() {
  document.querySelectorAll('[data-tab]').forEach((el) => el.classList.toggle('active', el.dataset.tab === current?.tab));
}

function renderNav() {
  $('bottom-nav').innerHTML = str(html`${NAV.map((n) =>
    n.fab
      ? html`<a class="nav-item fab" data-tab="${n.tab}" href="${n.href}" aria-label="${t(n.label)}"><span class="fab-circle">${icon(n.ico, 26)}</span><span class="nav-label">${t(n.label)}</span></a>`
      : html`<a class="nav-item" data-tab="${n.tab}" href="${n.href}">${icon(n.ico, 22)}<span class="nav-label">${t(n.label)}</span></a>`)}`);

  $('sidebar').innerHTML = str(html`
    <a class="side-brand" href="#/home">${logo(40)}<span><b>${t('app_name')}</b><small>${t('app_tagline')}</small></span></a>
    <nav class="side-nav">
      ${NAV.map((n) => html`<a class="side-link" data-tab="${n.tab}" href="${n.href}">${icon(n.ico, 20)}<span>${t(n.label)}</span></a>`)}
      <a class="side-link" data-tab="settings" href="#/settings">${icon('settings', 20)}<span>${t('settings_title')}</span></a>
    </nav>
    <div class="side-foot">${icon('shield', 16)}<span>${t('offline_ready')}</span></div>`);
  markActive();
}

function renderChrome() {
  const { view, params } = current;
  const title = typeof view.title === 'function' ? view.title(params) : view.title || '';
  const back = view.back ? view.back(params) : null;
  const actions = view.topActions ? view.topActions(params) : [];

  $('topbar').innerHTML = str(html`
    <div class="tb-left">
      ${back ? html`<button type="button" class="icon-btn tb-back" data-act="back" aria-label="${t('go_back')}">${icon('arrow-left', 22)}</button>` : ''}
      ${view.brand
        ? html`<div class="brand">${logo(38)}<span><b>${t('app_name')}</b><small>${greeting()}</small></span></div>`
        : html`<h1 class="tb-title">${title}</h1>`}
    </div>
    <div class="tb-right">
      ${actions.map((a) => html`<button type="button" class="icon-btn" data-act="${a.act}" aria-label="${a.label}">${icon(a.icon, 22)}</button>`)}
    </div>`);
  markActive();
  document.title = view.brand ? t('app_name') : `${title} · ${t('app_name')}`;
}

function renderRoute() {
  const { path, query } = parseHash();
  const route = ROUTES.find((r) => r.re.test(path));
  if (!route) return navigate('/home');
  const m = path.match(route.re);
  const params = { ...query };
  (route.keys || []).forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });

  if (current) removeScope(current.scope);
  const scope = pushScope();
  current = { view: route.view, params, scope, tab: route.tab };
  const back = route.view.back ? route.view.back(params) : null;
  on(scope, 'back', () => navigate(back || '/home'));

  const markup = route.view.render(params);
  if (markup === null) return; // the view redirected

  renderChrome();
  const outlet = $('outlet');
  outlet.innerHTML = markup;
  outlet.classList.remove('view-enter');
  void outlet.offsetWidth; // restart the enter animation
  outlet.classList.add('view-enter');
  route.view.mount && route.view.mount(outlet, params, scope);
  window.scrollTo(0, 0);
}

async function boot() {
  try {
    await init();
  } catch (err) {
    console.error('[app] init failed', err);
  }
  setLang(state.settings.lang);
  applyTheme(state.settings.theme);
  renderNav();
  setNavRenderer(renderNav);
  setRenderer(renderRoute);
  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('scroll', () => $('topbar').classList.toggle('scrolled', window.scrollY > 6), { passive: true });
  if (!location.hash) {
    // A sandboxed preview iframe has an opaque origin and forbids history changes.
    try { history.replaceState(null, '', '#/home'); } catch { /* keep the empty hash */ }
  }

  $('app').hidden = false;
  $('boot')?.remove();
  renderRoute();
  let pendingSyncRefresh = false;
  const hasFocusedInput = () => {
    const active = document.activeElement;
    return Boolean(active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable) && active.closest('#outlet'));
  };
  initSync((kind) => {
    if (kind === 'status' && location.hash === '#/settings') { refresh(); return; }
    if (kind !== 'data') return;
    if (hasFocusedInput()) {
      pendingSyncRefresh = true;
      // Non-blocking banner handled by views; just mark dirty
      return;
    }
    pendingSyncRefresh = false;
    refresh();
  });
  // Re-apply pending refresh when the user leaves the field / navigates
  document.addEventListener('blur', (e) => {
    if (pendingSyncRefresh && e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      // small delay to let the blur settle, then refresh if nothing else is focused
      setTimeout(() => { if (!hasFocusedInput() && pendingSyncRefresh) { pendingSyncRefresh = false; refresh(); } }, 150);
    }
  }, true);
  if (state.settings.pin) showLock();

  // Lock again after the app has been in the background for a while.
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (state.settings.pin && !isLocked() && hiddenAt && Date.now() - hiddenAt > 30000) showLock();
    hiddenAt = 0;
  });

  // Service workers need http(s); the single-file build (opened from disk) skips this.
  if ('serviceWorker' in navigator && !globalThis.__HK_SINGLE__ && /^https?:$/.test(location.protocol)) {
    const register = () => navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('[sw]', e));
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
}

boot();
