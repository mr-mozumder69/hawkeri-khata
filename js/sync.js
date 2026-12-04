// Real-time multi-device cloud sync via Firebase Realtime Database REST + SSE.
// Works 100% offline-first with record-level merge so concurrent offline edits on
// 2–3 phones are combined instead of silently overwriting each other.

import { state, uid, saveSettings, exportAll, applyRemoteSync, onDataChange } from './db.js';

const STORES = ['products', 'stockIn', 'hawkers', 'issues', 'payments'];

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

export const isValidFirebaseUrl = (url) => {
  try {
    const u = new URL(String(url || '').trim());
    const pathOk = u.pathname === '' || u.pathname === '/';
    return u.protocol === 'https:' && pathOk && !u.search && !u.hash
      && (u.hostname.endsWith('.firebaseio.com') || u.hostname.endsWith('.firebasedatabase.app'));
  } catch {
    return false;
  }
};

const endpoint = (url, key) => {
  if (!isValidFirebaseUrl(url)) return '';
  const cleanKey = encodeURIComponent(String(key || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_'));
  if (!cleanKey) return '';
  return `${new URL(String(url).trim()).origin}/hawkeri-khata/${cleanKey}.json`;
};

export const isSyncEnabled = () => Boolean(endpoint(state.settings.syncUrl, state.settings.syncKey));

function setStatus(st, err = '') {
  syncStatus.state = st;
  syncStatus.error = err;
  onUpdateCb && onUpdateCb('status');
}

const recTs = (r) => Number(r?.updated_at || r?.settled_at || r?.created_at || 0);

/** Merge local and remote snapshots record-by-record by id + tombstones. */
export function mergeSnapshots(local, remote) {
  const tombstones = { ...(local.tombstones || {}), ...(remote.tombstones || {}) };
  for (const id of Object.keys(tombstones)) {
    tombstones[id] = Math.max(Number(local.tombstones?.[id] || 0), Number(remote.tombstones?.[id] || 0));
  }
  const merged = { app: 'hawkeri-khata', version: 1, tombstones };
  for (const store of STORES) {
    const byId = new Map();
    for (const r of remote[store] || []) {
      if (r && r.id) byId.set(r.id, r);
    }
    for (const r of local[store] || []) {
      if (!r || !r.id) continue;
      const prev = byId.get(r.id);
      if (!prev || recTs(r) >= recTs(prev)) byId.set(r.id, r);
    }
    merged[store] = [...byId.values()].filter((r) => !(tombstones[r.id] && tombstones[r.id] > recTs(r)));
  }
  return merged;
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
    // Pull remote first to merge any concurrent offline edits from other phones
    let localSnap = { ...exportAll(), tombstones: state.settings.tombstones || {} };
    let merged = localSnap;
    const getRes = await fetch(url, { cache: 'no-store' });
    if (getRes.ok) {
      const remote = await getRes.json();
      if (remote && remote.app === 'hawkeri-khata' && remote.device_id !== deviceId) {
        merged = mergeSnapshots(localSnap, remote);
        await applyRemoteSync(merged);
        await saveSettings({ tombstones: merged.tombstones });
        onUpdateCb && onUpdateCb('data');
      }
    }

    const rev = uid('rev');
    const payload = {
      ...merged,
      settings: exportAll().settings,
      exported_at: new Date().toISOString(),
      updated_at: Date.now(),
      server_ts: { '.sv': 'timestamp' },
      rev,
      device_id: deviceId,
    };
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await saveSettings({ syncDirty: false, lastSyncAt: Date.now(), lastRemoteRev: rev });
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
  saveSettings({ syncDirty: true }).catch(() => {});
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushNow(); }, 1000);
}

async function handleRemote(data) {
  if (!data || data.app !== 'hawkeri-khata') return false;
  const deviceId = await getDeviceId();
  if (data.device_id === deviceId) return false;
  const rev = data.rev || `${data.server_ts || data.updated_at || 0}:${data.device_id || ''}`;
  if (rev && rev === state.settings.lastRemoteRev && !state.settings.syncForcePull) return false;

  const localSnap = { ...exportAll(), tombstones: state.settings.tombstones || {} };
  const merged = state.settings.syncForcePull ? data : mergeSnapshots(localSnap, data);
  await applyRemoteSync(merged);
  await saveSettings({
    tombstones: merged.tombstones || data.tombstones || {},
    lastRemoteRev: rev,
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
    if (!data) return await pushNow();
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
  await saveSettings({ syncUrl: '', syncKey: '', syncDirty: false, lastRemoteRev: '' });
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
