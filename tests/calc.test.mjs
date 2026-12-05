import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  issueTotals, stockMap, hawkerDue, hawkerLedger, hawkerProducts, buildHawkerSalePlan, previousDue, buildReport, lastNDays,
  validateIssue, validateSettlement, rangeFor, addDays, lowStockList, lastVanFare, totalDue,
} from '../js/calc.js';
import { isValidFirebaseUrl, mergeSnapshots, localOnlyCounts, snapshotIsMerged } from '../js/sync.js';
import { D } from '../js/i18n.js';

const iso = (n) => addDays('2026-12-04', n);

/** Tiny shop: 2 products, 2 hawkers. */
function shop() {
  return {
    products: [
      { id: 'p1', name: 'হুডি', cost_price: 180, sell_price: 250, min_stock: 10 },
      { id: 'p2', name: 'মার্ট', cost_price: 120, sell_price: 170, min_stock: 10 },
    ],
    stockIn: [
      { id: 's1', date: iso(-10), product_id: 'p1', qty: 100, unit_cost: 180, transport: 0 },
      { id: 's2', date: iso(-10), product_id: 'p2', qty: 50, unit_cost: 120, transport: 0 },
    ],
    hawkers: [{ id: 'h1', name: 'করিম' }, { id: 'h2', name: 'রফিক' }],
    issues: [],
    payments: [],
  };
}

test('PDF example: 100 hoodies given, 32 sold → 68 back, ৳8,000 − ৳50 van = ৳7,950', () => {
  const issue = {
    id: 'i1', date: iso(0), hawker_id: 'h1', status: 'settled', van_fare: 50, other_expense: 0,
    items: [{ product_id: 'p1', qty_given: 100, qty_returned: 68, price: 250, cost: 180 }],
  };
  const t = issueTotals(issue);
  assert.equal(t.soldQty, 32);
  assert.equal(t.returnedQty, 68);
  assert.equal(t.soldValue, 8000);
  assert.equal(t.net, 7950);
  assert.equal(t.givenValue, 25000);
  assert.equal(t.profit, 8000 - 32 * 180 - 50);
});

test('stock = bought − given + returned', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-1), hawker_id: 'h1', status: 'settled', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 40, qty_returned: 10, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(0), hawker_id: 'h2', status: 'pending', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 20, qty_returned: 0, price: 250, cost: 180 }] },
  );
  const m = stockMap(db);
  assert.equal(m.get('p1').stock, 100 - 40 - 20 + 10); // 50
  assert.equal(m.get('p2').stock, 50);
  // editing issue i2 must not count its own 20 pieces as "already out"
  assert.equal(stockMap(db, { excludeIssueId: 'i2' }).get('p1').stock, 70);
});

test('pending issues do not create due; previous due carries into the next day', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-1), hawker_id: 'h1', status: 'settled', van_fare: 50, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 10, qty_returned: 2, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(0), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 10, qty_returned: 0, price: 250, cost: 180 }] },
  );
  db.payments.push({ id: 'pay1', hawker_id: 'h1', date: iso(-1), amount: 1500, issue_id: 'i1' });
  // day 1: 8 × 250 = 2000 − 50 van = 1950, paid 1500 → 450 due
  assert.equal(hawkerDue(db, 'h1'), 450);
  assert.equal(previousDue(db, db.issues[1]), 450);

  // settle day 2: all 10 sold = 2500 − 60 van = 2440, hawker pays 2000 → 450 + 2440 − 2000 = 890
  db.issues[1].status = 'settled';
  db.issues[1].van_fare = 60;
  db.issues[1].items[0].qty_returned = 0;
  db.payments.push({ id: 'pay2', hawker_id: 'h1', date: iso(0), amount: 2000, issue_id: 'i2' });
  assert.equal(hawkerDue(db, 'h1'), 890);
  assert.equal(previousDue(db, db.issues[1]), 450);
  assert.equal(totalDue(db), 890);

  // a standalone payment later reduces the due
  db.payments.push({ id: 'pay3', hawker_id: 'h1', date: iso(1), amount: 900 });
  assert.equal(hawkerDue(db, 'h1'), -10); // 10 advance
});

test('ledger keeps a running balance and hides settlement payments as separate rows', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-2), hawker_id: 'h1', status: 'settled', van_fare: 50, other_expense: 20, created_at: 1, settled_at: 2,
      items: [{ product_id: 'p1', qty_given: 10, qty_returned: 2, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(0), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0, created_at: 3,
      items: [{ product_id: 'p2', qty_given: 5, qty_returned: 0, price: 170, cost: 120 }] },
  );
  db.payments.push(
    { id: 'pay1', hawker_id: 'h1', date: iso(-2), amount: 1000, issue_id: 'i1', created_at: 2 },
    { id: 'pay2', hawker_id: 'h1', date: iso(-1), amount: 300, created_at: 5 },
  );
  const ledger = hawkerLedger(db, 'h1');
  assert.deepEqual(ledger.map((e) => e.type), ['settlement', 'payment', 'pending']);
  assert.deepEqual(ledger.map((e) => e.balance), [1930 - 1000, 630, 630]);
  assert.equal(ledger[0].debit, 2000 - 50 - 20);
});

test('validateIssue allows 0-stock hawker assignment and checks invalid quantities; validateSettlement checks returns', () => {
  const db = shop();
  const ok = { date: iso(0), hawker_id: 'h1', items: [{ product_id: 'p1', qty_given: 100, price: 250 }] };
  assert.deepEqual(validateIssue(db, ok), []);

  // Assigning beyond godown stock is allowed (e.g. recording existing hawker stock before godown stock-in)
  const beyondGodown = { ...ok, items: [{ product_id: 'p1', qty_given: 101, price: 250 }] };
  assert.deepEqual(validateIssue(db, beyondGodown), []);

  assert.equal(validateIssue(db, { ...ok, hawker_id: '' })[0].code, 'hawker');
  assert.equal(validateIssue(db, { ...ok, items: [] })[0].code, 'items');
  assert.equal(validateIssue(db, { ...ok, items: [{ product_id: 'p1', qty_given: 2.5, price: 250 }] })[0].code, 'qty');
  assert.equal(validateIssue(db, { ...ok, items: [{ product_id: 'p1', qty_given: 0, price: 250 }] })[0].code, 'qty');

  // editing the same issue keeps its own pieces available
  db.issues.push({ id: 'i1', date: iso(0), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0,
    items: [{ product_id: 'p1', qty_given: 100, qty_returned: 0, price: 250, cost: 180 }] });
  assert.deepEqual(validateIssue(db, ok, { excludeId: 'i1' }), []);

  const issue = db.issues[0];
  assert.deepEqual(validateSettlement(issue, { returns: [30], van: 50, other: 0, paid: 17000 }), []);
  assert.equal(validateSettlement(issue, { returns: [101], van: 50, other: 0, paid: 0 })[0].code, 'return');
  assert.equal(validateSettlement(issue, { returns: [-1], van: 50, other: 0, paid: 0 })[0].code, 'return');
  assert.equal(validateSettlement(issue, { returns: [1.5], van: 50, other: 0, paid: 0 })[0].code, 'return');
  assert.equal(validateSettlement(issue, { returns: [0], van: -5, other: 0, paid: 0 })[0].code, 'van');
});

test('report: sales, profit, top hawkers, product performance, collected', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-1), hawker_id: 'h1', status: 'settled', van_fare: 50, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 10, qty_returned: 2, price: 250, cost: 180 },
              { product_id: 'p2', qty_given: 5, qty_returned: 0, price: 170, cost: 120 }] },
    { id: 'i2', date: iso(0), hawker_id: 'h2', status: 'settled', van_fare: 40, other_expense: 10,
      items: [{ product_id: 'p1', qty_given: 4, qty_returned: 0, price: 250, cost: 180 }] },
    { id: 'i3', date: iso(0), hawker_id: 'h2', status: 'pending', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p2', qty_given: 9, qty_returned: 0, price: 170, cost: 120 }] },
  );
  db.payments.push(
    { id: 'pay1', hawker_id: 'h1', date: iso(-1), amount: 2000, issue_id: 'i1' },
    { id: 'pay2', hawker_id: 'h2', date: iso(0), amount: 500, issue_id: 'i2' },
  );
  db.stockIn.push({ id: 's3', date: iso(0), product_id: 'p1', qty: 20, unit_cost: 180, transport: 100 });

  const r = buildReport(db, iso(-1), iso(0));
  assert.equal(r.summary.count, 2);                       // pending issue is excluded
  assert.equal(r.summary.sales, 2000 + 850 + 1000);      // 3850
  assert.equal(r.summary.collected, 2500);
  assert.equal(r.summary.expenses, 50 + 40 + 10 + 100);  // van + other + purchase transport
  assert.equal(r.summary.profit, (2000 - 8 * 180) + (850 - 5 * 120) + (1000 - 4 * 180) - 50 - 40 - 10 - 100);
  assert.equal(r.byHawker[0].hawker.id, 'h1');
  assert.equal(r.byProduct[0].product.id, 'p1');
  assert.equal(r.byProduct[0].sold, 12);
  assert.equal(r.byProduct[1].returned, 0);

  const week = lastNDays(db, 7, iso(0));
  assert.equal(week.length, 7);
  assert.equal(week[5].sales, 2850);
  assert.equal(week[6].sales, 1000);
});

test('period ranges: week starts on Saturday, month starts on the 1st', () => {
  assert.deepEqual(rangeFor('today', '2026-12-04'), { from: '2026-12-04', to: '2026-12-04' });
  assert.deepEqual(rangeFor('week', '2026-12-04'), { from: '2026-11-28', to: '2026-12-04' }); // Friday
  assert.deepEqual(rangeFor('week', '2026-12-05'), { from: '2026-12-05', to: '2026-12-05' }); // Saturday
  assert.deepEqual(rangeFor('month', '2026-12-04'), { from: '2026-12-01', to: '2026-12-04' });
});

test('low stock alert and van fare default', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-3), hawker_id: 'h1', status: 'settled', van_fare: 60, other_expense: 0, settled_at: 1,
      items: [{ product_id: 'p1', qty_given: 95, qty_returned: 0, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(-1), hawker_id: 'h1', status: 'settled', van_fare: 40, other_expense: 0, settled_at: 2,
      items: [{ product_id: 'p1', qty_given: 1, qty_returned: 0, price: 250, cost: 180 }] },
  );
  const low = lowStockList(db);
  assert.deepEqual(low.map((e) => e.product.id), ['p1']); // 4 left ≤ min 10
  assert.equal(low[0].stock, 4);
  assert.equal(lastVanFare(db, 'h1'), 40);
  assert.equal(lastVanFare(db, 'h1', 'i2'), 60);
  assert.equal(lastVanFare(db, 'h2'), 0);
});

test('hawkerProducts tracks given, sold, returned, and inHand separately per hawker', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-1), hawker_id: 'h1', status: 'settled', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 40, qty_returned: 15, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(0), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 20, qty_returned: 0, price: 250, cost: 180 },
              { product_id: 'p2', qty_given: 10, qty_returned: 0, price: 170, cost: 120 }] },
    { id: 'i3', date: iso(0), hawker_id: 'h2', status: 'settled', van_fare: 0, other_expense: 0,
      items: [{ product_id: 'p1', qty_given: 30, qty_returned: 5, price: 250, cost: 180 }] },
  );

  const h1 = hawkerProducts(db, 'h1');
  assert.equal(h1.length, 2);
  assert.deepEqual(
    { pid: h1[0].product_id, given: h1[0].given, sold: h1[0].sold, returned: h1[0].returned, inHand: h1[0].inHand },
    { pid: 'p1', given: 60, sold: 25, returned: 15, inHand: 20 },
  );
  assert.deepEqual(
    { pid: h1[1].product_id, given: h1[1].given, sold: h1[1].sold, returned: h1[1].returned, inHand: h1[1].inHand },
    { pid: 'p2', given: 10, sold: 0, returned: 0, inHand: 10 },
  );

  const h2 = hawkerProducts(db, 'h2');
  assert.equal(h2.length, 1);
  assert.deepEqual(
    { pid: h2[0].product_id, given: h2[0].given, sold: h2[0].sold, returned: h2[0].returned, inHand: h2[0].inHand },
    { pid: 'p1', given: 30, sold: 25, returned: 5, inHand: 0 },
  );
});

test('buildHawkerSalePlan: 100 in hand, sell 10 -> 90 stay with hawker, original date & stock stay exact', () => {
  const db = shop();
  db.issues.push({
    id: 'i1', date: iso(-1), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0, note: 'সকালের মাল',
    items: [{ product_id: 'p1', qty_given: 100, qty_returned: 0, price: 250, cost: 180 }],
  });

  const plan = buildHawkerSalePlan(db, 'h1', { p1: 10 }, { date: iso(0), van: 50 });
  assert.equal(plan.errors.length, 0);
  assert.deepEqual(plan.removePendingIds, ['i1']);
  assert.equal(plan.pendingDate, iso(-1));
  assert.equal(plan.pendingNote, 'সকালের মাল');
  assert.equal(plan.totals.soldQty, 10);
  assert.equal(plan.totals.net, 2450); // 10 * 250 - 50
  assert.equal(plan.remainingItems.length, 1);
  assert.equal(plan.remainingItems[0].qty_given, 90);

  // Apply plan to db and verify godown stock + hawkerProducts
  db.issues = [
    { id: 'i2', ...plan.settledIssue },
    { id: 'i3', date: iso(0), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0, items: plan.remainingItems },
  ];
  assert.equal(stockMap(db).get('p1').stock, 0); // 100 bought - 100 out (10 sold + 90 with hawker)
  assert.equal(hawkerDue(db, 'h1'), 2450);
  const hp = hawkerProducts(db, 'h1')[0];
  assert.deepEqual({ given: hp.given, sold: hp.sold, returned: hp.returned, inHand: hp.inHand }, { given: 100, sold: 10, returned: 0, inHand: 90 });
});

test('A1: buildHawkerSalePlan preserves per-source remainingIssues dates and notes', () => {
  const db = shop();
  db.issues.push(
    { id: 'i1', date: iso(-2), hawker_id: 'h1', status: 'pending', van_fare: 10, other_expense: 5, note: 'প্রথম চালান',
      items: [{ product_id: 'p1', qty_given: 10, qty_returned: 0, price: 250, cost: 180 }] },
    { id: 'i2', date: iso(-1), hawker_id: 'h1', status: 'pending', van_fare: 0, other_expense: 0, note: 'দ্বিতীয় চালান',
      items: [{ product_id: 'p1', qty_given: 20, qty_returned: 0, price: 250, cost: 180 }] },
  );
  const plan = buildHawkerSalePlan(db, 'h1', { p1: 12 }, { date: iso(0) });
  assert.equal(plan.errors.length, 0);
  // i1 (10) fully sold -> only i2 remains with 18 pcs and keeps iso(-1) and its note
  assert.equal(plan.remainingIssues.length, 1);
  assert.equal(plan.remainingIssues[0].sourceId, 'i2');
  assert.equal(plan.remainingIssues[0].date, iso(-1));
  assert.equal(plan.remainingIssues[0].note, 'দ্বিতীয় চালান');
  assert.equal(plan.remainingIssues[0].items[0].qty_given, 18);
});

test('A2: mergeSnapshots combines concurrent offline edits and respects tombstones', () => {
  const local = {
    products: [{ id: 'p1', name: 'A', updated_at: 100 }],
    stockIn: [], hawkers: [], issues: [{ id: 'iss_a', hawker_id: 'h1', updated_at: 200, items: [] }], payments: [],
    tombstones: { p_del: 300 },
  };
  const remote = {
    products: [{ id: 'p1', name: 'A2', updated_at: 150 }, { id: 'p_del', name: 'Del', updated_at: 100 }],
    stockIn: [], hawkers: [], issues: [{ id: 'iss_b', hawker_id: 'h2', updated_at: 250, items: [] }], payments: [],
    tombstones: {},
  };
  const merged = mergeSnapshots(local, remote);
  assert.equal(merged.products.length, 1);
  assert.equal(merged.products[0].name, 'A2'); // newer remote wins, p_del removed by tombstone
  assert.deepEqual(merged.issues.map((x) => x.id).sort(), ['iss_a', 'iss_b']); // both offline edits kept
});

test('A5: isValidFirebaseUrl accepts only Firebase RTDB origins and rejects others', () => {
  assert.equal(isValidFirebaseUrl('https://my-shop-default-rtdb.firebaseio.com'), true);
  assert.equal(isValidFirebaseUrl('https://my-shop-rtdb.asia-southeast1.firebasedatabase.app/'), true);
  assert.equal(isValidFirebaseUrl('https://example.com'), false);
  assert.equal(isValidFirebaseUrl('http://my-shop.firebaseio.com'), false);
  assert.equal(isValidFirebaseUrl('https://my-shop.firebaseio.com/subpath'), false);
});

test('A8: every t() literal key in js/ exists in both D.bn and D.en', () => {
  const keys = new Set();
  const walk = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js')) {
        const src = readFileSync(full, 'utf8');
        for (const m of src.matchAll(/\bt\(\s*'([a-z0-9_]+)'\s*[,)]/g)) keys.add(m[1]);
      }
    }
  };
  walk(new URL('../js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  for (const k of keys) {
    assert.ok(k in D.bn, `Missing bn key: ${k}`);
    assert.ok(k in D.en, `Missing en key: ${k}`);
  }
});

test('G3: mergeSnapshots clamps future timestamps (clock skew protection)', () => {
  const now = Date.now();
  const future = now + 60 * 60 * 1000; // 1 hour ahead
  const local = {
    products: [{ id: 'p1', name: 'Old', updated_at: now }],
    stockIn: [], hawkers: [], issues: [], payments: [],
    tombstones: {},
  };
  const remote = {
    products: [{ id: 'p1', name: 'FastClock', updated_at: future }],
    stockIn: [], hawkers: [], issues: [], payments: [],
    tombstones: {},
  };
  const merged = mergeSnapshots(local, remote);
  // Future timestamp should be clamped to now + 5min, so local (now) should win
  assert.equal(merged.products[0].name, 'Old');
});

test('A2 ext: localOnlyCounts detects records only in local', () => {
  const local = {
    products: [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }],
    stockIn: [], hawkers: [], issues: [], payments: [],
  };
  const remote = {
    products: [{ id: 'p1', name: 'A2' }],
    stockIn: [], hawkers: [], issues: [], payments: [],
  };
  const counts = localOnlyCounts(local, remote);
  assert.equal(counts.products, 1); // p2 is local-only
  assert.equal(counts.stockIn, 0);
  assert.equal(counts.hawkers, 0);
  assert.equal(counts.issues, 0);
  assert.equal(counts.payments, 0);
});

test('A2 ext: snapshotIsMerged detects differences', () => {
  const local = {
    products: [{ id: 'p1', name: 'A' }],
    stockIn: [], hawkers: [], issues: [], payments: [],
    tombstones: {},
  };
  const mergedSame = {
    products: [{ id: 'p1', name: 'A' }],
    stockIn: [], hawkers: [], issues: [], payments: [],
    tombstones: {},
  };
  const mergedDiff = {
    products: [{ id: 'p1', name: 'B' }],
    stockIn: [], hawkers: [], issues: [], payments: [],
    tombstones: {},
  };
  assert.ok(snapshotIsMerged(local, mergedSame));
  assert.ok(!snapshotIsMerged(local, mergedDiff));
});
