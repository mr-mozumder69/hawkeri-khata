// সেটিংস — language, theme, PIN lock, backup/restore, data reset, install.

import { state, exportAll, importAll, clearData, loadDemo } from '../db.js';
import { t } from '../i18n.js';
import { html, str, icon, logo, on, toast, confirmDialog, download, openSheet } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { setLanguage, setTheme } from '../prefs.js';
import { openPinSetup, openPinDisable } from '../lock.js';
import { pwa, installApp } from '../pwa.js';
import { todayISO } from '../calc.js';
import { syncStatus, isSyncEnabled, isValidFirebaseUrl, connectSync, disconnectSync, pullNow, pushNow } from '../sync.js';

const STORAGE_LABEL = { idb: 'storage_idb', local: 'storage_local_ls', memory: 'storage_memory' };
export const APP_VERSION = '1.0.0';

const SYNC_CHIP = {
  ok: ['green', 'sync_on'],
  syncing: ['amber', 'sync_syncing'],
  offline: ['amber', 'sync_offline'],
  error: ['red', 'sync_err'],
  off: ['', 'sync_disabled'],
};

function openSyncSheet() {
  const s = state.settings;
  const enabled = isSyncEnabled();
  const sh = openSheet({
    title: t('cloud_sync'),
    body: html`
      <form class="form" data-submit="save-sync" autocomplete="off">
        <p class="muted">${t('sync_guide')}</p>
        <label class="field">
          <span class="field-label">${t('sync_url')}</span>
          <input class="input" name="syncUrl" type="url" value="${s.syncUrl || ''}" placeholder="${t('sync_url_ph')}" data-autofocus>
        </label>
        <label class="field">
          <span class="field-label">${t('sync_key')}</span>
          <input class="input" name="syncKey" type="text" value="${s.syncKey || ''}" placeholder="${t('sync_key_ph')}">
        </label>
      </form>`,
    footer: html`
      <div class="row-2">
        ${enabled ? html`<button type="button" class="btn danger-ghost" data-act="disconnect">${t('sync_off')}</button>` : ''}
        <button type="button" class="btn primary ${enabled ? '' : 'block'}" data-act="save-sync">${t('save')}</button>
      </div>`,
  });
  on(sh.scope, 'save-sync', async () => {
    const syncUrl = sh.el.querySelector('[name=syncUrl]').value.trim();
    const syncKey = sh.el.querySelector('[name=syncKey]').value.trim();
    if (!isValidFirebaseUrl(syncUrl) || syncKey.length < 12) return toast(t('sync_invalid'), 'err');
    if (!enabled && !s.demo && (state.products.length || state.hawkers.length || state.issues.length)) {
      const ok = await confirmDialog({ title: t('sync_confirm_title'), text: t('sync_confirm_text'), yes: t('sync_setup') });
      if (!ok) return;
    }
    sh.close();
    const ok = await connectSync(syncUrl, syncKey);
    toast(ok ? t('sync_saved') : t('sync_offline'), ok ? 'ok' : '');
    refresh();
  });
  on(sh.scope, 'disconnect', async () => {
    await disconnectSync();
    sh.close();
    toast(t('sync_disconnected'));
    refresh();
  });
}

export default {
  title: () => t('settings_title'),
  back: () => '/home',

  render() {
    const s = state.settings;
    const seg = (act, current, options) => html`
      <div class="seg">
        ${options.map(([v, label]) => html`<button type="button" class="${current === v ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`)}
      </div>`;

    return str(html`
      <div class="settings">
        <section class="card set-card">
          <h3>${icon('globe', 18)}${t('language')}</h3>
          ${seg('lang', s.lang, [['bn', 'বাংলা'], ['en', 'English']])}
        </section>

        <section class="card set-card">
          <h3>${icon('sun', 18)}${t('theme')}</h3>
          ${seg('theme', s.theme, [['light', t('theme_light')], ['dark', t('theme_dark')], ['system', t('theme_system')]])}
        </section>

        <section class="card set-card">
          <h3>${icon('lock', 18)}${t('pin_lock')}</h3>
          <div class="set-row">
            <span>${s.pin ? t('pin_enabled') : t('pin_disabled')}</span>
            <button type="button" class="btn sm ${s.pin ? 'tonal' : 'primary'}" data-act="pin">${s.pin ? t('pin_off') : t('pin_on')}</button>
          </div>
        </section>

        <section class="card set-card">
          <h3>${icon('refresh', 18)}${t('cloud_sync')}</h3>
          <p class="muted">${t('sync_hint')}</p>
          ${(() => {
            const enabled = isSyncEnabled();
            const [cls, lbl] = SYNC_CHIP[enabled ? syncStatus.state : 'off'] || SYNC_CHIP.off;
            return html`
              <div class="set-row">
                <span>${enabled ? `${t('sync_key').split('(')[0].trim()}: ${s.syncKey}` : t('sync_disabled')}</span>
                <span class="chip ${cls}">${t(lbl)}</span>
              </div>
              ${enabled && syncStatus.state === 'error' && syncStatus.error ? html`<small class="danger">${syncStatus.error}</small>` : ''}
              ${enabled ? html`
                <div class="row-2 stack-sm">
                  <button type="button" class="btn tonal" data-act="sync-now">${icon('refresh', 18)}${t('sync_now')}</button>
                  <button type="button" class="btn tonal" data-act="sync-setup">${icon('edit', 18)}${t('edit')}</button>
                </div>` : html`
                <button type="button" class="btn primary block" data-act="sync-setup">${icon('refresh', 18)}${t('sync_setup')}</button>`}`;
          })()}
        </section>

        <section class="card set-card">
          <h3>${icon('database', 18)}${t('backup')}</h3>
          <p class="muted">${t('backup_hint')}</p>
          <div class="row-2 stack-sm">
            <button type="button" class="btn tonal" data-act="export">${icon('download', 18)}${t('backup_export')}</button>
            <button type="button" class="btn tonal" data-act="import">${icon('upload', 18)}${t('backup_import')}</button>
          </div>
          <input type="file" accept="application/json,.json" hidden data-change="file">
          <div class="set-row muted">
            <span>${icon('share', 18)}${t('drive_backup')}</span>
            <button type="button" class="btn sm tonal" data-act="share-backup">${icon('share', 16)}${t('share')}</button>
          </div>
        </section>

        <section class="card set-card">
          <h3>${icon('box', 18)}${t('data_section')}</h3>
          <button type="button" class="btn tonal block" data-act="demo">${icon('refresh', 18)}${t('load_demo')}</button>
          <button type="button" class="btn danger-ghost block" data-act="clear">${icon('trash', 18)}${t('clear_data')}</button>
        </section>

        <section class="card set-card">
          <h3>${icon('smartphone', 18)}${t('install_app')}</h3>
          <p class="muted">${t('install_hint')}</p>
          ${pwa.prompt ? html`<button type="button" class="btn primary block" data-act="install">${icon('download', 18)}${t('install_app')}</button>` : ''}
        </section>

        <section class="card set-card about">
          <h3>${icon('info', 18)}${t('about')}</h3>
          <div class="about-row">
            ${logo(48)}
            <div>
              <b>${t('app_name')}</b>
              <small>${t('version')} ${APP_VERSION} · ${t('offline_ready')}</small>
              <small>${t('storage_local')} · ${t(STORAGE_LABEL[state.storage] || 'storage_idb')}</small>
            </div>
          </div>
        </section>
      </div>`);
  },

  mount(root, params, scope) {
    const file = root.querySelector('input[type=file]');

    on(scope, 'lang', (el) => setLanguage(el.dataset.v));
    on(scope, 'theme', async (el) => { await setTheme(el.dataset.v); refresh(); });
    on(scope, 'sync-setup', openSyncSheet);
    on(scope, 'sync-now', async () => {
      const ok = state.settings.syncDirty ? await pushNow() : await pullNow({ force: true });
      toast(ok ? t('sync_done') : t('sync_offline'), ok ? 'ok' : 'err');
      refresh();
    });
    on(scope, 'pin', () => {
      if (state.settings.pin) openPinDisable({ onDone: refresh });
      else openPinSetup({ onDone: refresh });
    });
    on(scope, 'export', () => {
      download(`hawkeri-khata-backup-${todayISO()}.json`, JSON.stringify(exportAll(), null, 2), 'application/json');
      toast(t('backup_done'));
    });
    on(scope, 'share-backup', async () => {
      const name = `hawkeri-khata-backup-${todayISO()}.json`;
      const json = JSON.stringify(exportAll(), null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const f = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        try {
          await navigator.share({ files: [f], title: t('app_name') });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      download(name, json, 'application/json');
      toast(t('backup_done'));
    });
    on(scope, 'import', () => file && file.click());
    on(scope, 'file', async (el) => {
      const f = el.files && el.files[0];
      el.value = '';
      if (!f) return;
      let data;
      try {
        data = JSON.parse(await f.text());
      } catch {
        return toast(t('import_invalid'), 'err');
      }
      if (!data || data.app !== 'hawkeri-khata') return toast(t('import_invalid'), 'err');
      const ok = await confirmDialog({ title: t('import_confirm_title'), text: t('import_confirm_text'), yes: t('backup_import') });
      if (!ok) return;
      try {
        await importAll(data);
      } catch {
        return toast(t('import_invalid'), 'err');
      }
      toast(t('import_done'));
      navigate('/home');
    });
    on(scope, 'demo', async () => {
      const ok = await confirmDialog({ title: t('load_demo'), text: t('load_demo_confirm'), yes: t('load_demo') });
      if (!ok) return;
      await loadDemo();
      toast(t('demo_loaded'));
      navigate('/home');
    });
    on(scope, 'clear', async () => {
      const ok = await confirmDialog({ title: t('clear_confirm_title'), text: t('clear_confirm_text'), yes: t('clear_data') });
      if (!ok) return;
      await clearData();
      toast(t('data_cleared'));
      navigate('/home');
    });
    on(scope, 'install', async () => {
      await installApp();
      refresh();
    });
  },
};
