// Pure business logic for Hawkeri Khata.
// No DOM, no storage — everything here can be unit-tested in Node.
//
// Money rules (from the plan):
//   sold pieces   = given − returned
//   sales amount  = sold pieces × price
//   hawker owes   = sales amount − van fare − other expense
//   stock         = bought − given + returned
//   profit        = sales amount − cost of sold goods − van fare − other expense

export const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v !== 'string') return 0;
  const n = parseFloat(v.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const sum = (arr, pick = (x) => x) => arr.reduce((a, x) => a + num(pick(x)), 0);

/* ------------------------------------------------------------------ dates */

export function todayISO(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseISO(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return todayISO(d);
}

export const inRange = (iso, from, to) => iso >= from && iso <= to;

/** Period → {from, to}. The business week starts on Saturday. */
export function rangeFor(period, today = todayISO()) {
  switch (period) {
    case 'today':
      return { from: today, to: today };
    case 'week': {
      const back = (parseISO(today).getDay() + 1) % 7; // Sat → 0 … Fri → 6
      return { from: addDays(today, -back), to: today };
    }
    case 'month':
      return { from: `${today.slice(0, 8)}01`, to: today };
    default:
      return { from: '0000-01-01', to: '9999-12-31' };
  }
}

/* ----------------------------------------------------------------- issues */

export function issueTotals(issue) {
  let givenQty = 0, returnedQty = 0, soldQty = 0;
  let givenValue = 0, soldValue = 0, costValue = 0;
  for (const it of issue.items || []) {
    const given = num(it.qty_given);
    const returned = num(it.qty_returned);
    const price = num(it.price);
    const sold = Math.max(0, given - returned);
    givenQty += given;
    returnedQty += returned;
    soldQty += sold;
    givenValue += given * price;
    soldValue += sold * price;
    costValue += sold * num(it.cost);
  }
  const van = num(issue.van_fare);
  const other = num(issue.other_expense);
  return {
    givenQty, returnedQty, soldQty,
    givenValue, soldValue, costValue,
    van, other, expenses: van + other,
    net: soldValue - van - other,               // what the hawker owes for this issue
    profit: soldValue - costValue - van - other,
  };
}

export const sortIssues = (list) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || 0) - (a.created_at || 0));

export const pendingIssues = (db) => sortIssues(db.issues.filter((i) => i.status !== 'settled'));

/* ------------------------------------------------------------------ stock */

/**
 * Stock per product: bought − given + returned.
 * `excludeIssueId` lets the edit form ignore the issue being replaced.
 */
export function stockMap(db, { excludeIssueId } = {}) {
  const m = new Map();
  for (const p of db.products) m.set(p.id, { product: p, bought: 0, given: 0, returned: 0, withHawkers: 0, stock: 0, totalStock: 0 });
  for (const s of db.stockIn) {
    const e = m.get(s.product_id);
    if (e) e.bought += num(s.qty);
  }
  for (const iss of db.issues) {
    if (iss.id === excludeIssueId) continue;
    for (const it of iss.items || []) {
      const e = m.get(it.product_id);
      if (!e) continue;
      e.given += num(it.qty_given);
      if (iss.status === 'settled') e.returned += num(it.qty_returned);
      else e.withHawkers += num(it.qty_given);
    }
  }
  for (const e of m.values()) {
    e.stock = e.bought - e.given + e.returned;
    e.totalStock = Math.max(0, e.stock) + e.withHawkers;
  }
  return m;
}

export const isLowStock = (entry) => entry.stock <= num(entry.product.min_stock);

export function lowStockList(db) {
  return [...stockMap(db).values()]
    .filter(isLowStock)
    .sort((a, b) => a.stock - b.stock || a.product.name.localeCompare(b.product.name));
}

/* ---------------------------------------------------------------- hawkers */

export function paymentsForIssue(db, issueId) {
  return db.payments.filter((p) => p.issue_id === issueId);
}

export function hawkerDue(db, hawkerId) {
  let debit = 0;
  for (const iss of db.issues) {
    if (iss.hawker_id === hawkerId && iss.status === 'settled') debit += issueTotals(iss).net;
  }
  let credit = 0;
  for (const p of db.payments) if (p.hawker_id === hawkerId) credit += num(p.amount);
  return debit - credit;
}

export const totalDue = (db) => db.hawkers.reduce((a, h) => a + hawkerDue(db, h.id), 0);

/**
 * Due the hawker already had before this issue was settled.
 * Works for pending issues too (net = 0, paid = 0).
 */
export function previousDue(db, issue) {
  const paid = sum(paymentsForIssue(db, issue.id), (p) => p.amount);
  const net = issue.status === 'settled' ? issueTotals(issue).net : 0;
  return hawkerDue(db, issue.hawker_id) - net + paid;
}

/** Full ledger (খাতা) for one hawker, oldest first, with a running balance. */
export function hawkerLedger(db, hawkerId) {
  const entries = [];
  for (const iss of db.issues) {
    if (iss.hawker_id !== hawkerId) continue;
    const t = issueTotals(iss);
    if (iss.status === 'settled') {
      entries.push({
        type: 'settlement', id: iss.id, date: iss.date, ts: iss.settled_at || iss.created_at || 0,
        debit: t.net, credit: sum(paymentsForIssue(db, iss.id), (p) => p.amount),
        totals: t, items: iss.items, note: iss.note || '',
      });
    } else {
      entries.push({
        type: 'pending', id: iss.id, date: iss.date, ts: iss.created_at || 0,
        debit: 0, credit: 0, totals: t, items: iss.items, note: iss.note || '',
      });
    }
  }
  for (const p of db.payments) {
    if (p.hawker_id !== hawkerId || p.issue_id) continue;
    entries.push({ type: 'payment', id: p.id, date: p.date, ts: p.created_at || 0, debit: 0, credit: num(p.amount), note: p.note || '' });
  }
  entries.sort((a, b) => a.date.localeCompare(b.date) || a.ts - b.ts);
  let bal = 0;
  for (const e of entries) {
    bal += e.debit - e.credit;
    e.balance = bal;
  }
  return entries;
}

/**
 * Per-product account for one hawker across all their issues:
 *   given    = total pieces taken
 *   sold     = total pieces sold (settled issues)
 *   returned = total pieces returned (settled issues)
 *   inHand   = pieces currently with the hawker (given − sold − returned)
 */
export function hawkerProducts(db, hawkerId) {
  const byProd = new Map();
  for (const iss of db.issues) {
    if (iss.hawker_id !== hawkerId) continue;
    const settled = iss.status === 'settled';
    for (const it of iss.items || []) {
      const pid = it.product_id;
      const e = byProd.get(pid) || {
        product: db.products.find((p) => p.id === pid),
        product_id: pid,
        given: 0,
        sold: 0,
        returned: 0,
        inHand: 0,
        salesValue: 0,
      };
      const given = num(it.qty_given);
      e.given += given;
      if (settled) {
        const ret = num(it.qty_returned);
        const sold = Math.max(0, given - ret);
        e.returned += ret;
        e.sold += sold;
        e.salesValue += sold * num(it.price);
      }
      e.inHand = Math.max(0, e.given - e.sold - e.returned);
      byProd.set(pid, e);
    }
  }
  return [...byProd.values()].sort(
    (a, b) => b.inHand - a.inHand || b.given - a.given || (a.product?.name || '').localeCompare(b.product?.name || '', 'bn')
  );
}

/**
 * Build a settlement + carry-forward plan when a hawker sells some of the
 * pieces currently in their hand and keeps the rest for the next day.
 */
export function buildHawkerSalePlan(db, hawkerId, salesMap, { date = todayISO(), van = 0, other = 0, note = '' } = {}) {
  const pending = db.issues
    .filter((i) => i.hawker_id === hawkerId && i.status !== 'settled')
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.created_at || 0) - (b.created_at || 0));
  const byProd = new Map();
  let pendingDate = date;
  const notes = [];

  for (const iss of pending) {
    if (iss.date && iss.date < pendingDate) pendingDate = iss.date;
    if (iss.note && !notes.includes(iss.note)) notes.push(iss.note);
    for (const it of iss.items || []) {
      const q = num(it.qty_given);
      if (q <= 0) continue;
      const cur = byProd.get(it.product_id) || {
        product_id: it.product_id,
        qty: 0,
        price: num(it.price),
        cost: num(it.cost),
      };
      cur.qty += q;
      cur.price = num(it.price);
      cur.cost = num(it.cost);
      byProd.set(it.product_id, cur);
    }
  }

  const settledItems = [];
  const remainingItems = [];
  const errors = [];
  const toDeduct = new Map();

  for (const entry of byProd.values()) {
    const sold = num(salesMap[entry.product_id] ?? 0);
    if (!Number.isInteger(sold) || sold < 0 || sold > entry.qty) {
      errors.push({ code: 'sale', product_id: entry.product_id, max: entry.qty });
      continue;
    }
    toDeduct.set(entry.product_id, sold);
    if (sold > 0) {
      settledItems.push({
        product_id: entry.product_id,
        qty_given: sold,
        qty_returned: 0,
        price: entry.price,
        cost: entry.cost,
      });
    }
    const left = entry.qty - sold;
    if (left > 0) {
      remainingItems.push({
        product_id: entry.product_id,
        qty_given: left,
        qty_returned: 0,
        price: entry.price,
        cost: entry.cost,
      });
    }
  }

  // Deduct sold pieces FIFO across original pending issues so each remaining issue keeps its own date, note & expenses
  const remainingIssues = [];
  for (const iss of pending) {
    const kept = [];
    for (const it of iss.items || []) {
      const q = num(it.qty_given);
      if (q <= 0) continue;
      const remDeduct = toDeduct.get(it.product_id) || 0;
      const take = Math.min(q, remDeduct);
      toDeduct.set(it.product_id, remDeduct - take);
      if (q - take > 0) {
        kept.push({
          product_id: it.product_id,
          qty_given: q - take,
          qty_returned: 0,
          price: num(it.price),
          cost: num(it.cost),
        });
      }
    }
    if (kept.length) {
      remainingIssues.push({
        sourceId: iss.id,
        date: iss.date || date,
        note: iss.note || '',
        van_fare: num(iss.van_fare),
        other_expense: num(iss.other_expense),
        items: kept,
      });
    }
  }

  const totalSold = sum(settledItems, (it) => it.qty_given);
  if (!errors.length && totalSold <= 0) errors.push({ code: 'empty' });

  const settledIssue = {
    date,
    hawker_id: hawkerId,
    van_fare: num(van),
    other_expense: num(other),
    status: 'settled',
    note: note.trim(),
    items: settledItems,
  };
  const totals = issueTotals(settledIssue);

  return {
    errors,
    removePendingIds: pending.map((i) => i.id),
    settledIssue,
    remainingItems,
    remainingIssues,
    pendingDate: pending.length ? pendingDate : date,
    pendingNote: notes.join(' · '),
    totals,
  };
}

/** Van fare used the last time this hawker settled — used as the default. */
export function lastVanFare(db, hawkerId, exceptIssueId) {
  const settled = db.issues
    .filter((i) => i.hawker_id === hawkerId && i.status === 'settled' && i.id !== exceptIssueId)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.settled_at || 0) - (a.settled_at || 0));
  return settled.length ? num(settled[0].van_fare) : 0;
}

/* ---------------------------------------------------------------- reports */

export function buildReport(db, from, to) {
  const issues = db.issues.filter((i) => i.status === 'settled' && inRange(i.date, from, to));
  const byHawker = new Map();
  const byProduct = new Map();
  const daily = new Map();

  const summary = { sales: 0, profit: 0, expenses: 0, cost: 0, givenValue: 0, soldQty: 0, givenQty: 0, returnedQty: 0, count: issues.length };

  for (const iss of issues) {
    const t = issueTotals(iss);
    summary.sales += t.soldValue;
    summary.profit += t.profit;
    summary.expenses += t.expenses;
    summary.cost += t.costValue;
    summary.givenValue += t.givenValue;
    summary.soldQty += t.soldQty;
    summary.givenQty += t.givenQty;
    summary.returnedQty += t.returnedQty;

    const h = byHawker.get(iss.hawker_id) || { hawker: db.hawkers.find((x) => x.id === iss.hawker_id), sales: 0, profit: 0, count: 0, soldQty: 0 };
    h.sales += t.soldValue; h.profit += t.profit; h.count += 1; h.soldQty += t.soldQty;
    byHawker.set(iss.hawker_id, h);

    const d = daily.get(iss.date) || { date: iss.date, sales: 0, profit: 0 };
    d.sales += t.soldValue; d.profit += t.profit;
    daily.set(iss.date, d);

    for (const it of iss.items || []) {
      const p = byProduct.get(it.product_id) || { product: db.products.find((x) => x.id === it.product_id), given: 0, returned: 0, sold: 0, sales: 0, profit: 0 };
      const given = num(it.qty_given), returned = num(it.qty_returned), sold = Math.max(0, given - returned);
      p.given += given; p.returned += returned; p.sold += sold;
      p.sales += sold * num(it.price);
      p.profit += sold * (num(it.price) - num(it.cost));
      byProduct.set(it.product_id, p);
    }
  }

  const payments = db.payments.filter((p) => inRange(p.date, from, to));
  const collected = sum(payments, (p) => p.amount);
  const purchaseTransport = sum(db.stockIn.filter((s) => inRange(s.date, from, to)), (s) => s.transport);

  return {
    from, to,
    summary: { ...summary, collected, purchaseTransport, expenses: summary.expenses + purchaseTransport, profit: summary.profit - purchaseTransport },
    byHawker: [...byHawker.values()].filter((x) => x.hawker).sort((a, b) => b.sales - a.sales),
    byProduct: [...byProduct.values()].filter((x) => x.product).sort((a, b) => b.sales - a.sales),
    daily: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)),
    payments,
  };
}

/** Sales for the last n days (oldest → newest), used by the home/report chart. */
export function lastNDays(db, n, today = todayISO()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    let sales = 0, profit = 0;
    for (const iss of db.issues) {
      if (iss.date !== date || iss.status !== 'settled') continue;
      const t = issueTotals(iss);
      sales += t.soldValue; profit += t.profit;
    }
    out.push({ date, sales, profit });
  }
  return out;
}

/* ------------------------------------------------------------- validation */

/** Validate an issue (মাল দেওয়া) before saving. Returns a list of error codes. */
export function validateIssue(db, form, { excludeId } = {}) {
  const errors = [];
  if (!form.date) errors.push({ code: 'date' });
  if (!form.hawker_id || !db.hawkers.some((h) => h.id === form.hawker_id)) errors.push({ code: 'hawker' });
  const items = form.items || [];
  if (!items.length) errors.push({ code: 'items' });

  const seen = new Set();
  for (const it of items) {
    const p = db.products.find((x) => x.id === it.product_id);
    if (!p) { errors.push({ code: 'product' }); continue; }
    if (seen.has(it.product_id)) errors.push({ code: 'duplicate', name: p.name });
    seen.add(it.product_id);
    const q = num(it.qty_given);
    if (!(q > 0) || !Number.isInteger(q)) {
      errors.push({ code: 'qty', name: p.name });
    }
    if (num(it.price) < 0) errors.push({ code: 'price', name: p.name });
  }
  return errors;
}

/** Validate a settlement (দিন শেষের হিসাব). */
export function validateSettlement(issue, { returns, van, other, paid }) {
  const errors = [];
  (issue.items || []).forEach((it, i) => {
    const r = returns[i];
    const max = num(it.qty_given);
    if (!Number.isInteger(r) || r < 0 || r > max) errors.push({ code: 'return', index: i, name: it.product_id, n: max });
  });
  for (const [code, v] of [['van', van], ['other', other], ['paid', paid]]) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) errors.push({ code });
  }
  return errors;
}
