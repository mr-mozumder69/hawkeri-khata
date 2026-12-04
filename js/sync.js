// Real-time multi-device cloud sync via Firebase Realtime Database REST + SSE.
// Works 100% offline-first: local edits save to IndexedDB immediately, queue when
// offline, and auto-sync to all connected phones as soon as internet is available.

import { state, uid, saveSettings, exportAll, applyRemoteSync, onDataChange } from './db.js';

let pushTimer = null;
let es = null;
let onUpdateCb = null;
let pushing = false;

export const syncStatus = {
  state: 'off', // 'off' | 'syncing' | 'ok' | 'offline' | 'error'
  error: '',
};

const getDeviceId = async () => {
  if (state.settings.deviceId) return state.settings.deviceId;
  const id = uid('dev');
  await saveSettings({ deviceId: id });
  return id;
};

const endpoint = (url, key) => {
  const raw = String(url || '').trim();
  const cleanKey = encodeURIComponent(String(key || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_'));
  if (!raw || !cleanKey) return '';
  try {
    const origin = new URL(raw).origin;
    return `${origin}/hawkeri-khata/${cleanKey}.json`;
  } catch {
    return '';
  }
};

export const isSyncEnabled = () => Boolean(endpoint(state.settings.syncUrl, state.settings.syncKey));

function setStatus(st, err = '') {
  syncStatus.state = st;
  syncStatus.error = err;
  onUpdateCb && onUpdateCb('status');
}

export async function pushNow() {
  const url = endpoint(state.settings.syncUrl, state.settings.syncKey);
  if (!url || pushing) return false;
  if (!navigator.onLine) {
    setStatus('offline');
    return false;
  }
  pushing = true;
  setStatus('syncing');
  try {
    const deviceId = await getDeviceId();
    const updatedAt = Math.max(Date.now(), state.settings.dataUpdatedAt || 0);
    const payload = {
      ...exportAll(),
      updated_at: updatedAt,
      device_id: deviceId,
    };
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await saveSettings({ syncDirty: false, lastSyncAt: Date.now(), dataUpdatedAt: updatedAt });
    setStatus('ok');
    return true;
  } catch (err) {
    setStatus(navigator.onLine ? 'error' : 'offline', err?.message || 'Sync failed');
    return false;
  } finally {
    pushing = false;
  }
}

export function schedulePush() {
  if (!isSyncEnabled()) return;
  saveSettings({ syncDirty: true, dataUpdatedAt: Date.now() }).catch(() => {});
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushNow(); }, 1000);
}

async function handleRemote(data) {
  if (!data || data.app !== 'hawkeri-khata') return false;
  const deviceId = await getDeviceId();
  if (data.device_id === deviceId) return false;
  const remoteTs = Number(data.updated_at || 0);
  const localTs = Number(state.settings.dataUpdatedAt || 0);
  if (remoteTs && localTs && remoteTs <= localTs && !state.settings.syncForcePull) return false;
  await applyRemoteSync(data);
  await saveSettings({
    dataUpdatedAt: remoteTs || Date.now(),
    lastSyncAt: Date.now(),
    syncDirty: false,
    syncForcePull: false,
  });
  setStatus('ok');
  onUpdateCb && onUpdateCb('data');
  return true;
}

export async function pullNow({ force = false } = {}) {
  const url = endpoint(state.settings.syncUrl, state.settings.syncKey);
  if (!url) return false;
  if (!navigator.onLine) {
    setStatus('offline');
    return false;
  }
  setStatus('syncing');
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data) {
      // Remote is empty — push our current local data up.
      return await pushNow();
    }
    if (force) await saveSettings({ syncForcePull: true });
    await handleRemote(data);
    setStatus('ok');
    return true;
  } catch (err) {
    setStatus(navigator.onLine ? 'error' : 'offline', err?.message || 'Pull failed');
    return false;
  }
}

export function stopLiveStream() {
  if (es) {
    es.close();
    es = null;
  }
}

export function startLiveStream() {
  stopLiveStream();
  const url = endpoint(state.settings.syncUrl, state.settings.syncKey);
  if (!url || !('EventSource' in globalThis)) return;
  try {
    es = new EventSource(url);
    const onEvt = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg && msg.path === '/' && msg.data) handleRemote(msg.data);
      } catch { /* ignore malformed SSE */ }
    };
    es.addEventListener('put', onEvt);
    es.onerror = () => {
      if (!navigator.onLine) setStatus('offline');
    };
  } catch { /* ignore */ }
}

export async function connectSync(syncUrl, syncKey) {
  await saveSettings({ syncUrl: syncUrl.trim(), syncKey: syncKey.trim() });
  if (!isSyncEnabled()) {
    stopLiveStream();
    setStatus('off');
    return false;
  }
  startLiveStream();
  const ok = await pullNow({ force: false });
  if (ok && state.settings.syncDirty) await pushNow();
  return ok;
}

export async function disconnectSync() {
  clearTimeout(pushTimer);
  stopLiveStream();
  await saveSettings({ syncUrl: '', syncKey: '', syncDirty: false });
  setStatus('off');
}

export function initSync(onUpdate) {
  onUpdateCb = onUpdate;
  onDataChange(() => { schedulePush(); });

  window.addEventListener('online', () => {
    if (!isSyncEnabled()) return;
    if (state.settings.syncDirty) pushNow();
    else pullNow();
    startLiveStream();
  });
  window.addEventListener('offline', () => {
    if (isSyncEnabled()) setStatus('offline');
  });

  if (!isSyncEnabled()) {
    setStatus('off');
    return;
  }
  setStatus(navigator.onLine ? 'syncing' : 'offline');
  if (navigator.onLine) {
    if (state.settings.syncDirty) pushNow().then(() => startLiveStream());
    else pullNow().then(() => startLiveStream());
  }
}
