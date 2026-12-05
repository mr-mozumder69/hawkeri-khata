// Offline-first storage.
//
// All records live in memory (`state`) for fast rendering and are written through to
// IndexedDB. If IndexedDB is not available the app falls back to localStorage and then
// to plain memory, so it never fails to start.
//
// Records (maps 1:1 to the tables in the plan):
//   products  { id, name, name_en?, category, cost_price, sell_price, min_stock, created_at }
//   stockIn   { id, date, product_id, qty, unit_cost, transport, supplier, note, created_at }
//   hawkers   { id, name, name_en?, phone, address, created_at }
//   issues    { id, date, hawker_id, van_fare, other_expense, status, note, created_at, settled_at?,
//               items: [{ product_id, qty_given, qty_returned, price, cost }] }
//   payments  { id, hawker_id, date, amount, issue_id?, note, created_at }

import { buildDemo } from './demo.js';
import { toast } from './ui.js';
import { t } from './i18n.js';

const DB_NAME = 'hawkeri-khata';
const DB_VERSION = 1;
const DATA_STORES = ['products', 'stockIn', 'hawkers', 'issues', 'payments'];
const STORES = [...DATA_STORES, 'meta'];
const LS_PREFIX = 'hawkeri-khata:v1:';

export const DEFAULT_SETTINGS = { lang: 'bn', theme: 'system', pin: null, seeded: false, demo: false, demoBanner: true };

export const state = {
  products: [], stockIn: [], hawkers: [], issues: [], payments: [],
  settings: { ...DEFAULT_SETTINGS },
  ready: false,
  storage: 'idb', // 'idb' | 'local' | 'memory'
};

export function uid(prefix = 'id') {
  const rand = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 10)
    : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

/* --------------------------------------------------------------- backends */

function idbBackend(db) {
  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const done = (tx) => new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
  return {
    getAll: (s) => req(db.transaction(s).objectStore(s).getAll()),
    put: (s, rec) => req(db.transaction(s, 'readwrite').objectStore(s).put(rec)),
    putMany: (s, recs) => {
      const tx = db.transaction(s, 'readwrite');
      const os = tx.objectStore(s);
      for (const r of recs) os.put(r);
      return done(tx);
    },
    del: (s, id) => req(db.transaction(s, 'readwrite').objectStore(s).delete(id)),
    clear: (s) => req(db.transaction(s, 'readwrite').objectStore(s).clear()),
  };
}

function keyValueBackend(read, write) {
  const upsert = (arr, rec) => {
    const i = arr.findIndex((x) => x.id === rec.id);
    if (i >= 0) arr[i] = rec; else arr.push(rec);
  };
  return {
    getAll: async (s) => read(s),
    put: async (s, rec) => { const arr = read(s); upsert(arr, rec); write(s, arr); },
    putMany: async (s, recs) => { const arr = read(s); for (const r of recs) upsert(arr, r); write(s, arr); },
    del: async (s, id) => write(s, read(s).filter((x) => x.id !== id)),
    clear: async (s) => write(s, []),
  };
}

function localBackend() {
  return keyValueBackend(
    (s) => { try { return JSON.parse(localStorage.getItem(LS_PREFIX + s) || '[]'); } catch { return []; } },
    (s, arr) => localStorage.setItem(LS_PREFIX + s, JSON.stringify(arr)),
  );
}

function memoryBackend() {
  const mem = {};
  return keyValueBackend(
    (s) => mem[s] || [],
    (s, arr) => { mem[s] = arr; },
  );
}

let backend = null;
const changeListeners = new Set();
export const onDataChange = (fn) => { changeListeners.add(fn); return () => changeListeners.delete(fn); };
const notifyChange = () => { for (const fn of changeListeners) fn(); };

/** Current timestamp, adjusted by the learned clock offset (0 until first sync). */
export const recordNow = () => Date.now() + Number(state.settings.syncClockOffset || 0);

async function write(promise) {
  try {
    await promise;
  } catch (err) {
    console.error('[db] write failed', err);
    toast(t('error'), 'err');
    throw err;
  }
}

/* ------------------------------------------------------------------- init */

export async function init() {
  try {
    if (!('indexedDB' in globalThis)) throw new Error('IndexedDB not supported');
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
    backend = idbBackend(db);
    state.storage = 'idb';
  } catch (err) {
    console.warn('[db] IndexedDB unavailable, falling back', err);
    try {
      localStorage.setItem(LS_PREFIX + '__probe', '1');
      localStorage.removeItem(LS_PREFIX + '__probe');
      backend = localBackend();
      state.storage = 'local';
    } catch {
      backend = memoryBackend();
      state.storage = 'memory';
    }
  }

  const [products, stockIn, hawkers, issues, payments, meta] = await Promise.all(STORES.map((s) => backend.getAll(s)));
  Object.assign(state, { products, stockIn, hawkers, issues, payments });
  const saved = meta.find((m) => m.id === 'settings');
  if (saved) Object.assign(state.settings, saved);

  if (!state.settings.seeded) await loadDemo();
  state.ready = true;
}

const persistSettings = () => write(backend.put('meta', { id: 'settings', ...state.settings }));

export async function saveSettings(patch) {
  Object.assign(state.settings, patch);
  await persistSettings();
}

/* --------------------------------------------------------------- products */

const recordTombstone = (id) => {
  if (!id) return;
  const map = { ...(state.settings.tombstones || {}), [id]: recordNow() };
  const keys = Object.keys(map);
  if (keys.length > 500) {
    keys.sort((a, b) => map[a] - map[b]);
    for (let i = 0; i < keys.length - 500; i++) delete map[keys[i]];
  }
  state.settings.tombstones = map;
  persistSettings().catch(() => {});
};

export async function putProduct(product) {
  const rec = { ...product, updated_at: recordNow() };
  const i = state.products.findIndex((x) => x.id === rec.id);
  if (i >= 0) state.products[i] = rec; else state.products.push(rec);
  await write(backend.put('products', rec));
  notifyChange();
  return rec;
}

export const productInUse = (productId) =>
  state.issues.some((i) => i.items.some((it) => it.product_id === productId)) || state.stockIn.some((s) => s.product_id === productId);

export async function deleteProduct(id) {
  state.products = state.products.filter((x) => x.id !== id);
  await write(backend.del('products', id));
  recordTombstone(id);
  notifyChange();
}

/* ---------------------------------------------------------------- stock in */

export async function putStockIn(rec) {
  const item = { ...rec, updated_at: recordNow() };
  const i = state.stockIn.findIndex((x) => x.id === item.id);
  if (i >= 0) state.stockIn[i] = item; else state.stockIn.push(item);
  await write(backend.put('stockIn', item));
  notifyChange();
  return item;
}

export async function deleteStockIn(id) {
  state.stockIn = state.stockIn.filter((x) => x.id !== id);
  await write(backend.del('stockIn', id));
  recordTombstone(id);
  notifyChange();
}

/* ----------------------------------------------------------------- hawkers */

export async function putHawker(hawker) {
  const rec = { ...hawker, updated_at: recordNow() };
  const i = state.hawkers.findIndex((x) => x.id === rec.id);
  if (i >= 0) state.hawkers[i] = rec; else state.hawkers.push(rec);
  await write(backend.put('hawkers', rec));
  notifyChange();
  return rec;
}

export const hawkerInUse = (hawkerId) =>
  state.issues.some((i) => i.hawker_id === hawkerId) || state.payments.some((p) => p.hawker_id === hawkerId);

export async function deleteHawker(id) {
  state.hawkers = state.hawkers.filter((x) => x.id !== id);
  await write(backend.del('hawkers', id));
  recordTombstone(id);
  notifyChange();
}

/* ------------------------------------------------------------------ issues */

export async function putIssue(issue) {
  const rec = { ...issue, updated_at: recordNow() };
  const i = state.issues.findIndex((x) => x.id === rec.id);
  if (i >= 0) state.issues[i] = rec; else state.issues.push(rec);
  await write(backend.put('issues', rec));
  notifyChange();
  return rec;
}

export async function deleteIssue(id) {
  const linked = state.payments.filter((p) => p.issue_id === id);
  state.issues = state.issues.filter((x) => x.id !== id);
  state.payments = state.payments.filter((p) => p.issue_id !== id);
  await write(backend.del('issues', id));
  recordTombstone(id);
  for (const p of linked) {
    await write(backend.del('payments', p.id));
    recordTombstone(p.id);
  }
  notifyChange();
}

/* ---------------------------------------------------------------- payments */

export async function putPayment(payment) {
  const rec = { ...payment, updated_at: recordNow() };
  const i = state.payments.findIndex((x) => x.id === rec.id);
  if (i >= 0) state.payments[i] = rec; else state.payments.push(rec);
  await write(backend.put('payments', rec));
  notifyChange();
  return rec;
}

export async function deletePayment(id) {
  state.payments = state.payments.filter((x) => x.id !== id);
  await write(backend.del('payments', id));
  recordTombstone(id);
  notifyChange();
}

/* ------------------------------------------------------- backup / restore */

export function exportAll() {
  const { lang, theme } = state.settings;
  return {
    app: 'hawkeri-khata',
    version: 1,
    exported_at: new Date().toISOString(),
    settings: { lang, theme },
    products: state.products,
    stockIn: state.stockIn,
    hawkers: state.hawkers,
    issues: state.issues,
    payments: state.payments,
  };
}

const isArr = (v) => Array.isArray(v);
const num = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const str = (v) => (v == null ? '' : String(v));
const withId = (r) => r && r.id != null && r.id !== '';

/** Coerce a backup file into the exact record shapes the app expects. */
function sanitize(data) {
  return {
    products: data.products.filter(withId).map((p) => ({
      ...p, name: str(p.name), category: str(p.category) || 'other',
      cost_price: num(p.cost_price), sell_price: num(p.sell_price), min_stock: num(p.min_stock),
    })),
    stockIn: data.stockIn.filter(withId).map((s) => ({
      ...s, date: str(s.date), product_id: str(s.product_id),
      qty: num(s.qty), unit_cost: num(s.unit_cost), transport: num(s.transport),
    })),
    hawkers: data.hawkers.filter(withId).map((h) => ({ ...h, name: str(h.name), phone: str(h.phone), address: str(h.address) })),
    issues: data.issues.filter(withId).map((i) => {
      const settled = i.status === 'settled';
      return {
        ...i, date: str(i.date), hawker_id: str(i.hawker_id),
        van_fare: num(i.van_fare), other_expense: num(i.other_expense),
        status: settled ? 'settled' : 'pending',
        items: i.items.filter((it) => it && it.product_id != null).map((it) => ({
          ...it, product_id: str(it.product_id),
          qty_given: num(it.qty_given), qty_returned: num(it.qty_returned),
          price: num(it.price), cost: num(it.cost),
        })),
      };
    }),
    payments: data.payments.filter(withId).map((p) => ({
      ...p, hawker_id: str(p.hawker_id), date: str(p.date), amount: num(p.amount),
    })),
  };
}

/** Replace everything with a backup. Throws if the file does not look like a backup. */
export async function importAll(data) {
  const ok =
    data && data.app === 'hawkeri-khata' &&
    DATA_STORES.every((s) => isArr(data[s])) &&
    data.issues.every((i) => i && i.id && i.hawker_id && isArr(i.items));
  if (!ok) throw new Error('invalid backup');

  await replaceAll(sanitize(data));
  await saveSettings({ seeded: true, demo: false, demoBanner: false });
  notifyChange();
}

/** Apply a remote sync snapshot without triggering another push. */
export async function applyRemoteSync(data) {
  await replaceAll(sanitize(data));
  await saveSettings({ seeded: true, demo: false, demoBanner: false });
}

async function replaceAll(data) {
  for (const s of DATA_STORES) await backend.clear(s);
  for (const s of DATA_STORES) {
    const recs = data[s];
    // Structured-clone friendly copies (drops anything exotic that came from a file).
    const clean = JSON.parse(JSON.stringify(recs));
    state[s] = clean;
    if (clean.length) await write(backend.putMany(s, clean));
  }
}

export async function clearData() {
  await replaceAll({ products: [], stockIn: [], hawkers: [], issues: [], payments: [] });
  await saveSettings({ seeded: true, demo: false, demoBanner: false });
  notifyChange();
}

export async function loadDemo() {
  await replaceAll(buildDemo());
  await saveSettings({ seeded: true, demo: true, demoBanner: true });
  notifyChange();
}
