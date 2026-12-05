// Real-time multi-device cloud sync via Firebase Realtime Database REST + SSE.
// Works 100% offline-first with record-level merge so concurrent offline edits on
// 2–3 phones are combined instead of silently overwriting each other.

import { state, uid, saveSettings, exportAll, applyRemoteSync, onDataChange } from './db.js';
import { t } from './i18n.js';
import { openSheet, on, toast, confirmDialog } from './ui.js';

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

const recTs = (r) => {
  const t = Number(r?.updated_at || r?.settled_at || r?.created_at || 0);
  // Never trust a timestamp in the future (clock skew protection) — cap at now
  return Math.min(t, Date.now());
};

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

/** Count records present locally but missing from remote (per store). */
export function localOnlyCounts(local, remote) {
  const counts = {};
  for (const store of STORES) {
    const remoteIds = new Set((remote[store] || []).map((r) => r && r.id).filter(Boolean));
    const localIds = (local[store] || []).map((r) => r && r.id).filter(Boolean);
    counts[store] = localIds.filter((id) => !remoteIds.has(id)).length;
  }
  return counts;
}

/** Check whether merged snapshot actually differs from local data. */
export function snapshotIsMerged(local, merged) {
  for (const store of STORES) {
    const localIds = new Set((local[store] || []).map((r) => r && r.id).filter(Boolean));
    const mergedIds = new Set((merged[store] || []).map((r) => r && r.id).filter(Boolean));
    if (localIds.size !== mergedIds.size) return false;
    const mergedById = new Map((merged[store] || []).map((r) => [r && r.id, r]));
    for (const id of localIds) {
      if (!mergedById.has(id)) return false;
      const localRec = (local[store] || []).find((r) => r && r.id === id);
      const mergedRec = mergedById.get(id);
      if (JSON.stringify(localRec) !== JSON.stringify(mergedRec)) return false;
    }
  }
  return JSON.stringify(local.tombstones || {}) === JSON.stringify(merged.tombstones || {});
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
    let localSnap = { ...exportAll(), tombstones: state.settings.tombstones || {} };
    let merged = localSnap;

    // Pull remote first to merge any concurrent offline edits from other phones
    const getRes = await fetch(url, { cache: 'no-store' });
    if (getRes.ok) {
      const remote = await getRes.json();
      if (remote && remote.app === 'hawkeri-khata' && remote.device_id !== deviceId) {
        merged = mergeSnapshots(localSnap, remote);
        await applyRemoteSync(merged);
        await saveSettings({ tombstones: merged.tombstones });
        if (!snapshotIsMerged(localSnap, merged)) onUpdateCb && onUpdateCb('data');
      }
    }

    // Retry loop: after PUT, re-read the cloud and push again while any local
    // record is missing or the cloud changed. Closes the race when two phones
    // come back online at the same moment.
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
    let res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    // Verify: re-read cloud and retry while any local record is missing
    let attempts = 0;
    const maxAttempts = 5;
    while (attempts < maxAttempts) {
      attempts++;
      const verifyRes = await fetch(url, { cache: 'no-store' });
      if (!verifyRes.ok) break;
      const cloud = await verifyRes.json();
      if (!cloud || cloud.app !== 'hawkeri-khata') break;
      const counts = localOnlyCounts({ ...exportAll(), tombstones: state.settings.tombstones || {} }, cloud);
      const totalMissing = Object.values(counts).reduce((a, b) => a + b, 0);
      if (totalMissing === 0) break;
      // Some local records are missing from cloud — merge and push again
      const localSnap2 = { ...exportAll(), tombstones: state.settings.tombstones || {} };
      merged = mergeSnapshots(localSnap2, cloud);
      await applyRemoteSync(merged);
      await saveSettings({ tombstones: merged.tombstones });
      if (!snapshotIsMerged(localSnap2, merged)) onUpdateCb && onUpdateCb('data');
      const payload2 = {
        ...merged,
        settings: exportAll().settings,
        exported_at: new Date().toISOString(),
        updated_at: Date.now(),
        server_ts: { '.sv': 'timestamp' },
        rev: uid('rev'),
        device_id: deviceId,
      };
      res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload2),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    }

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

    // Before a force replace, detect local-only records and ask the user (A6).
    if (force) {
      const localSnap = { ...exportAll(), tombstones: state.settings.tombstones || {} };
      const counts = localOnlyCounts(localSnap, data);
      const totalMissing = Object.values(counts).reduce((a, b) => a + b, 0);
      if (totalMissing > 0) {
        const detail = Object.entries(counts)
          .filter(([, c]) => c > 0)
          .map(([s, c]) => `${c} × ${s}`)
          .join(', ');
        const ok = await confirmDialog({
          title: t('sync_replace_title'),
          text: t('sync_replace_text', { n: totalMissing, detail }),
          yes: t('sync_replace_yes'),
          no: t('sync_replace_no'),
          danger: true,
        });
        if (!ok) return false;
      }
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
