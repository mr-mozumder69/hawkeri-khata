// Demo data for the first run, so the app does not look empty.
// Everything is relative to "today" and generated from a fixed seed.

import { todayISO, addDays, stockMap, issueTotals } from './calc.js';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PRODUCTS = [
  // id, বাংলা নাম, English name, category, cost, sell, low-stock alert, first purchase qty
  ['p_hoodie', 'হুডি', 'Hoodie', 'hoodie', 180, 250, 12, 200],
  ['p_sweat', 'সুইট শার্ট', 'Sweat Shirt', 'sweat_shirt', 150, 210, 12, 170],
  ['p_zipper', 'জিপার সুইট শার্ট', 'Zipper Sweat Shirt', 'zipper', 170, 240, 10, 130],
  ['p_mart', 'মার্ট', 'Mart', 'mart', 120, 170, 10, 150],
  ['p_panjabi', 'পাঞ্জাবি', 'Panjabi', 'panjabi', 220, 320, 8, 70],
  ['p_tshirt', 'টি-শার্ট', 'T-Shirt', 'tshirt', 90, 130, 15, 190],
  ['p_jeans', 'জিন্স প্যান্ট', 'Jeans Pant', 'pant', 260, 380, 8, 55],
  ['p_cap', 'শীতের ক্যাপ', 'Winter Cap', 'cap', 40, 70, 20, 230],
];

const HAWKERS = [
  ['h_karim', 'করিম মিয়া', 'Karim Mia', '০১৭১১-২২৩৩৪৪', 'মিরপুর ১০'],
  ['h_rafiq', 'রফিকুল ইসলাম', 'Rafiqul Islam', '০১৮১৯-৫৫৬৬৭৭', 'মোহাম্মদপুর'],
  ['h_jalil', 'আব্দুল জলিল', 'Abdul Jalil', '০১৯১২-৩৩৪৪৫৫', 'নিউ মার্কেট'],
  ['h_sohel', 'সোহেল রানা', 'Sohel Rana', '০১৬১৫-৮৮৯৯০০', 'ফার্মগেট'],
  ['h_monir', 'মনির হোসেন', 'Monir Hossain', '০১৭৫৫-৬৬৭৭৮৮', 'বনানী'],
];

export function buildDemo(today = todayISO()) {
  const rnd = mulberry32(20261204);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const ts = (date, hhmm) => new Date(`${date}T${hhmm}:00`).getTime();

  const products = PRODUCTS.map(([id, name, name_en, category, cost_price, sell_price, min_stock]) => ({
    id, name, name_en, category, cost_price, sell_price, min_stock, created_at: ts(addDays(today, -30), '10:00'),
  }));
  const hawkers = HAWKERS.map(([id, name, name_en, phone, address]) => ({
    id, name, name_en, phone, address, created_at: ts(addDays(today, -30), '10:05'),
  }));

  // First purchase, two weeks ago
  const stockIn = PRODUCTS.map(([id, , , , cost, , , qty], i) => ({
    id: `s_first_${id}`, date: addDays(today, -14), product_id: id, qty, unit_cost: cost,
    transport: i % 2 === 0 ? 300 : 0, supplier: i < 4 ? 'চায়না টেক্সটাইল' : 'গুলিস্তান হোলসেল', note: '',
    created_at: ts(addDays(today, -14), '11:00'),
  }));

  const issues = [];
  const payments = [];
  let n = 0;

  const makeIssue = (date, hawkerId, lines, morning = '09:30') => {
    const issue = {
      id: `i_demo_${++n}`, date, hawker_id: hawkerId, van_fare: 0, other_expense: 0, status: 'pending', note: '',
      created_at: ts(date, morning),
      items: lines.map(([pid, qty]) => {
        const p = products.find((x) => x.id === pid);
        return { product_id: pid, qty_given: qty, qty_returned: 0, price: p.sell_price, cost: p.cost_price };
      }),
    };
    issues.push(issue);
    return issue;
  };

  const settle = (issue, { van, other = 0, rate, paidRate = 1 }) => {
    issue.items.forEach((it) => {
      it.qty_returned = Math.min(it.qty_given, Math.round(it.qty_given * (rate + rnd() * 0.18)));
    });
    issue.van_fare = van;
    issue.other_expense = other;
    issue.status = 'settled';
    issue.settled_at = ts(issue.date, '19:30');
    const paid = Math.round((issueTotals(issue).net * paidRate) / 10) * 10;
    if (paid > 0) {
      payments.push({ id: `pay_demo_${++n}`, hawker_id: issue.hawker_id, date: issue.date, amount: paid, issue_id: issue.id, note: '', created_at: issue.settled_at });
    }
  };

  // Nine days of history
  for (let back = 9; back >= 1; back--) {
    const date = addDays(today, -back);
    const active = hawkers.filter(() => rnd() < 0.62).slice(0, 4);
    for (const h of active) {
      const chosen = [...products].sort(() => rnd() - 0.5).slice(0, int(2, 4));
      const lines = chosen.map((p) => [p.id, int(6, p.id === 'p_cap' ? 20 : p.id === 'p_jeans' ? 8 : 16)]);
      const issue = makeIssue(date, h.id, lines);
      settle(issue, { van: 40 + 10 * int(0, 3), other: rnd() < 0.25 ? 20 : 0, rate: 0.04 + rnd() * 0.16, paidRate: rnd() < 0.7 ? 1 : 0.6 });
    }
  }

  // A couple of standalone payments against older dues
  for (const [back, hawkerId, amount] of [[5, 'h_karim', 1500], [2, 'h_rafiq', 1200], [1, 'h_monir', 800]]) {
    payments.push({ id: `pay_demo_${++n}`, hawker_id: hawkerId, date: addDays(today, -back), amount, issue_id: null, note: 'আগের বাকি', created_at: ts(addDays(today, -back), '20:00') });
  }

  // Today: one already settled, two waiting for the evening settlement
  const jalil = makeIssue(today, 'h_jalil', [['p_hoodie', 8], ['p_panjabi', 5], ['p_cap', 15]], '09:10');
  jalil.items[0].qty_returned = 1;
  jalil.items[2].qty_returned = 3;
  jalil.van_fare = 50;
  jalil.status = 'settled';
  jalil.settled_at = ts(today, '10:20');
  payments.push({ id: `pay_demo_${++n}`, hawker_id: 'h_jalil', date: today, amount: issueTotals(jalil).net, issue_id: jalil.id, note: '', created_at: jalil.settled_at });

  makeIssue(today, 'h_karim', [['p_hoodie', 10], ['p_sweat', 8], ['p_zipper', 6], ['p_cap', 20]], '09:40');
  makeIssue(today, 'h_sohel', [['p_mart', 10], ['p_tshirt', 12], ['p_jeans', 5]], '10:05');

  // Top up anything that ran low, as if a fresh purchase arrived three days ago
  const db = { products, stockIn, hawkers, issues, payments };
  for (const e of stockMap(db).values()) {
    if (e.stock < e.product.min_stock + 4) {
      stockIn.push({
        id: `s_top_${e.product.id}`, date: addDays(today, -3), product_id: e.product.id,
        qty: e.product.min_stock + 40 - e.stock, unit_cost: e.product.cost_price, transport: 0,
        supplier: pick(['চায়না টেক্সটাইল', 'গুলিস্তান হোলসেল', 'সুন্দরবন স্কয়ার']), note: '', created_at: ts(addDays(today, -3), '12:00'),
      });
    }
  }

  // Let the product with the least stock sit exactly at its alert level, so the
  // low-stock warning is visible while exploring the demo.
  const lowest = [...stockMap(db).values()].sort((a, b) => a.stock - b.stock)[0];
  if (lowest) lowest.product.min_stock = Math.max(lowest.product.min_stock, lowest.stock);

  return db;
}
