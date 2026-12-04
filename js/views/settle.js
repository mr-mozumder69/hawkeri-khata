// ফেরত ও হিসাব — the end-of-day settlement.
//
// sold = given − returned, money = sold × price, hawker owes = money − van fare − other expense.
// Saving marks the issue settled, puts the returns back into stock and records the payment.

import { state, uid, putIssue, putPayment, deletePayment, deleteIssue } from '../db.js';
import { t, money, fmt, digits, parseNum, fmtDate, relDay, pick } from '../i18n.js';
import { html, str, icon, avatar, on, toast, emptyState, notFound, confirmDialog } from '../ui.js';
import { navigate } from '../router.js';
import {
  issueTotals, pendingIssues, paymentsForIssue, previousDue, lastVanFare, validateSettlement, sum, num,
} from '../calc.js';
import { product, hawker } from './common.js';

/* ------------------------------------------------------------ pending list */

export const SettleListView = {
  title: () => t('settle_list_title'),
  back: () => '/home',

  render() {
    const pending = pendingIssues(state);
    if (!pending.length) {
      return str(emptyState({
        ico: 'clipboard-check',
        title: t('pending_none'),
        text: t('pending_none_sub'),
        action: html`<button type="button" class="btn primary" data-act="issue">${icon('plus', 20)}${t('qa_issue')}</button>`,
      }));
    }
    const groups = new Map();
    for (const i of pending) {
      if (!groups.has(i.date)) groups.set(i.date, []);
      groups.get(i.date).push(i);
    }
    return str(html`
      <p class="page-sub">${t('pending_list_sub')}</p>
      ${[...groups.entries()].map(([date, list]) => html`
        <section class="section">
          <div class="section-head"><h2>${relDay(date)}</h2><span class="muted">${fmtDate(date, 'medium')}</span></div>
          <div class="list">
            ${list.map((issue) => {
      const tt = issueTotals(issue);
      return html`
                <button type="button" class="row" data-act="open" data-id="${issue.id}">
                  ${avatar(pick(hawker(issue.hawker_id)))}
                  <span class="row-main">
                    <b>${pick(hawker(issue.hawker_id))}</b>
                    <small>${t('pcs', { n: fmt(tt.givenQty) })} · ${t('items_n', { n: fmt(issue.items.length) })}</small>
                  </span>
                  <span class="row-end">
                    <b class="amount">${money(tt.givenValue)}</b>
                    <span class="chip amber">${t('settle_now')}</span>
                  </span>
                </button>`;
    })}
          </div>
        </section>`)}`);
  },

  mount(root, params, scope) {
    on(scope, 'open', (el) => navigate('/settle/' + el.dataset.id));
    on(scope, 'issue', () => navigate('/issue'));
  },
};

/* ------------------------------------------------------------- settlement */

let S = null; // form state for the settlement being edited

let freshId = null;
/** The receipt shows a "done" animation only right after saving. */
export const markFresh = (id) => { freshId = id; };
export const takeFresh = (id) => {
  const f = freshId === id;
  freshId = null;
  return f;
};

const calc = () => {
  const tt = issueTotals({
    ...S.issue,
    items: S.issue.items.map((it, i) => ({ ...it, qty_returned: S.returns[i] })),
    van_fare: S.van,
    other_expense: S.other,
  });
  const total = S.prev + tt.net;
  return { ...tt, total, left: total - S.paid };
};

const leftLabel = (left) => (left < 0 ? t('advance_left') : t('due_left'));
const leftClass = (left) => (left > 0 ? 'danger' : left < 0 ? 'info' : 'ok');

function refresh() {
  const q = (sel) => document.querySelector(sel);
  const c = calc();
  S.issue.items.forEach((it, i) => {
    const row = q(`.s-item[data-i="${i}"]`);
    if (!row) return;
    const given = num(it.qty_given);
    const ret = S.returns[i];
    const ok = Number.isInteger(ret) && ret >= 0 && ret <= given;
    row.classList.toggle('invalid', !ok);
    const soldInp = row.querySelector('[data-input="sold"]');
    if (soldInp && document.activeElement !== soldInp) soldInp.value = ok ? digits(given - ret) : '';
    const retInp = row.querySelector('[data-input="ret"]');
    if (retInp && document.activeElement !== retInp) retInp.value = ok ? digits(ret) : '';
    row.querySelector('[data-amt]').textContent = ok ? money((given - ret) * num(it.price)) : '';
  });
  q('[data-sales]').textContent = money(c.soldValue);
  q('[data-net]').textContent = money(c.net);
  q('[data-total]').textContent = money(c.total);
  q('[data-left-label]').textContent = leftLabel(c.left);
  q('[data-left]').textContent = money(Math.abs(c.left));
  q('[data-left]').className = leftClass(c.left);
  q('[data-bar-label]').textContent = leftLabel(c.left);
  q('[data-bar-left]').textContent = money(Math.abs(c.left));
  q('[data-bar-left]').className = leftClass(c.left);
  q('[data-warn]').hidden = !(c.left < 0);
  const eqEl = q('[data-eq]');
  if (eqEl) {
    eqEl.textContent = `${money(S.prev)} + ${money(c.net)} − ${money(S.paid)} = ${money(Math.abs(c.left))}${c.left < 0 ? ` (${t('advance')})` : ''}`;
  }
  document.querySelectorAll('[data-act="pay-mode"]').forEach((b) => {
    const m = b.dataset.m;
    const onMode = (m === 'due' && S.paid === 0)
      || (m === 'full' && S.paid > 0 && S.paid >= Math.max(0, c.total))
      || (m === 'part' && S.paid > 0 && S.paid < Math.max(0, c.total));
    b.classList.toggle('on', onMode);
  });
  try {
    localStorage.setItem(`hk:draft:settle:${S.issue.id}`, JSON.stringify({
      ts: Date.now(), returns: S.returns, van: S.van, other: S.other, paid: S.paid, note: S.note,
    }));
  } catch { /* ignore storage quota */ }
}

function setPaid(value) {
  S.paid = Math.max(0, value);
  const input = document.querySelector('[data-input="paid"]');
  if (input) input.value = digits(S.paid);
}

function setReturn(i, value, fromInput = false) {
  const max = num(S.issue.items[i].qty_given);
  S.returns[i] = value;
  const row = document.querySelector(`.s-item[data-i="${i}"]`);
  if (row && !fromInput) row.querySelector('[data-input="ret"]').value = digits(value);
  refresh();
}

let savingSettle = false;
async function save() {
  if (savingSettle) return;
  const errs = validateSettlement(S.issue, S);
  if (errs.length) {
    const e = errs[0];
    const name = e.code === 'return' ? pick(product(S.issue.items[e.index].product_id)) : '';
    toast(e.code === 'return' ? t('err_return', { name, n: fmt(e.n) }) : t('err_amount'), 'err');
    return;
  }
  const c = calc();
  if (c.soldQty === 0) {
    const ok = await confirmDialog({ title: t('all_return'), text: t('confirm_all_return'), yes: t('save') });
    if (!ok) return;
  }
  savingSettle = true;
  const saveBtn = document.querySelector('[data-act="save"]');
  if (saveBtn) saveBtn.disabled = true;
  try {
    const updated = {
      ...S.issue,
      items: S.issue.items.map((it, i) => ({ ...it, qty_returned: S.returns[i] })),
      van_fare: S.van,
      other_expense: S.other,
      status: 'settled',
      settled_at: S.issue.settled_at || Date.now(),
      note: S.note.trim(),
    };
    await putIssue(updated);
    for (const p of paymentsForIssue(state, updated.id)) await deletePayment(p.id);
    if (S.paid > 0) {
      await putPayment({
        id: uid('pay'), hawker_id: updated.hawker_id, date: updated.date, amount: S.paid,
        issue_id: updated.id, note: '', created_at: Date.now(),
      });
    }
    try { localStorage.removeItem(`hk:draft:settle:${updated.id}`); } catch { /* ignore */ }
    navigator.vibrate?.(10);
    markFresh(updated.id);
    toast(t('settlement_saved'));
    navigate('/receipt/' + updated.id);
  } finally {
    savingSettle = false;
    if (saveBtn) saveBtn.disabled = false;
  }
}

export const SettleView = {
  title: () => t('settle_title'),
  back: () => '/settle',
  topActions: () => [{ icon: 'trash', act: 'delete', label: t('delete_issue') }],

  render({ id }) {
    const issue = state.issues.find((i) => i.id === id);
    if (!issue) { S = null; return str(notFound()); }

    const settled = issue.status === 'settled';
    const h = hawker(issue.hawker_id);
    const givenQty = sum(issue.items, (it) => it.qty_given);
    let hasDraft = false;
    let draft = null;
    try {
      const raw = localStorage.getItem(`hk:draft:settle:${id}`);
      if (raw) {
        const d = JSON.parse(raw);
        const fresh = !d?.ts || (Date.now() - d.ts < 86400000);
        if (d && fresh && Array.isArray(d.returns) && d.returns.length === issue.items.length) {
          draft = d;
          hasDraft = true;
        }
      }
    } catch { /* ignore */ }

    const defaultVan = settled ? num(issue.van_fare) : lastVanFare(state, issue.hawker_id, issue.id);
    const defaultPaid = settled ? sum(paymentsForIssue(state, issue.id), (p) => p.amount) : Math.max(0, previousDue(state, issue) + issueTotals({ ...issue, van_fare: defaultVan }).net);
    S = {
      issue,
      returns: draft ? draft.returns.map((x) => num(x)) : issue.items.map((it) => num(it.qty_returned)),
      van: draft ? num(draft.van) : defaultVan,
      other: draft ? num(draft.other) : num(issue.other_expense),
      paid: draft ? num(draft.paid) : defaultPaid,
      paidTouched: settled || Boolean(draft),
      note: draft ? String(draft.note || '') : (issue.note || ''),
      prev: previousDue(state, issue),
      lastVan: lastVanFare(state, issue.hawker_id, issue.id),
      hasDraft,
    };

    return str(html`
      <div class="settle">
        ${S.hasDraft ? html`
          <div class="draft-bar">
            <span>${t('draft_found')}</span>
            <button type="button" class="btn sm tonal" data-act="discard-draft">${t('draft_discard')}</button>
          </div>` : ''}
        <div class="eq-bar" data-eq></div>
        <section class="card who">
          ${avatar(pick(h), 'lg')}
          <span class="who-main">
            <b>${pick(h)}</b>
            <small>${fmtDate(issue.date, 'medium')} · ${t('given_summary', { n: fmt(givenQty), m: fmt(issue.items.length) })}</small>
          </span>
          ${settled ? html`<span class="chip green">${icon('check', 14)}${t('done')}</span>` : ''}
        </section>

        <section class="card items-card">
          <div class="items-head">
            <h3>${t('col_return')} <small class="muted">(${t('full_settle_tag')})</small></h3>
            <div class="chips">
              <button type="button" class="chip-btn" data-act="all-sold">${t('all_sold')}</button>
              <button type="button" class="chip-btn" data-act="half-sold">${t('half_sold')}</button>
              <button type="button" class="chip-btn" data-act="all-return">${t('all_return')}</button>
            </div>
          </div>
          <div class="s-items">
            ${issue.items.map((it, i) => html`
              <div class="s-item" data-i="${i}">
                <div class="s-name">
                  <b>${pick(product(it.product_id))}</b>
                  <small>${money(it.price)} ${t('price_per')}</small>
                </div>
                <div class="s-given"><small>${t('col_given')}</small><b>${fmt(it.qty_given)}</b></div>
                <div class="s-dual">
                  <label>${t('col_sold')}<input type="text" inputmode="numeric" value="${digits(Math.max(0, num(it.qty_given) - S.returns[i]))}" data-input="sold" data-i="${i}" aria-label="${t('col_sold')}"></label>
                  <label>${t('col_return')}<input type="text" inputmode="numeric" value="${digits(S.returns[i])}" data-input="ret" data-i="${i}" aria-label="${t('col_return')}"></label>
                </div>
                <div class="s-sold"><em data-amt></em></div>
              </div>`)}
          </div>
        </section>

        <section class="card calc">
          <div class="cl"><span>${t('sales_amount')}</span><b data-sales>৳০</b></div>
          <label class="cl input">
            <span class="cl-label">${icon('truck', 18)}${t('van_fare')}</span>
            <span class="money-in"><i>৳</i><input type="text" inputmode="decimal" value="${digits(S.van)}" data-input="van" aria-label="${t('van_fare')}"></span>
          </label>
          <div class="van-chips">
            ${[...new Set([0, 50, 100, 200, S.lastVan].filter((v) => v >= 0))].map((v) => html`
              <button type="button" class="chip-btn" data-act="van-chip" data-v="${v}">${v === 0 ? fmt(0) : money(v)}</button>`)}
          </div>
          <label class="cl input">
            <span class="cl-label">${icon('receipt', 18)}${t('other_expense')}</span>
            <span class="money-in"><i>৳</i><input type="text" inputmode="decimal" value="${digits(S.other)}" data-input="other" aria-label="${t('other_expense')}"></span>
          </label>
          <div class="cl strong"><span>${t('today_receivable')}</span><b data-net>৳০</b></div>
          <div class="cl"><span>${t('prev_due')}</span><b data-prev>${money(S.prev)}</b></div>
          <div class="cl total"><span>${t('total_receivable')}</span><b data-total>৳০</b></div>
          <div class="pay-modes">
            <button type="button" class="pay-mode" data-act="pay-mode" data-m="full">${t('pay_full')}</button>
            <button type="button" class="pay-mode" data-act="pay-mode" data-m="part">${t('pay_part')}</button>
            <button type="button" class="pay-mode" data-act="pay-mode" data-m="due">${t('pay_due')}</button>
          </div>
          <label class="cl input paid">
            <span class="cl-label">${icon('banknote', 18)}${t('paid')}</span>
            <span class="money-in"><i>৳</i><input type="text" inputmode="decimal" value="${digits(S.paid ?? 0)}" data-input="paid" aria-label="${t('paid')}"></span>
          </label>
          <div class="cl result"><span data-left-label>${t('due_left')}</span><b data-left>৳০</b></div>
          <p class="warn" data-warn hidden>${icon('info', 16)}${t('overpaid_warn')}</p>
          <label class="field note">
            <span class="field-label">${t('f_note')}</span>
            <input class="input" value="${S.note}" data-input="note" placeholder="…">
          </label>
        </section>

        <section class="sticky-bar">
          <div class="sb-info">
            <small data-bar-label>${t('due_left')}</small>
            <b data-bar-left>৳০</b>
          </div>
          <button type="button" class="btn primary" data-act="save">${icon('check', 20)}${t('save_settlement')}</button>
        </section>
      </div>`);
  },

  mount(root, params, scope) {
    on(scope, 'go-home', () => navigate('/home'));
    if (!S) return;
    // A pending issue starts with "today's amount paid in full".
    if (S.paid === null) setPaid(calc().net);
    refresh();

    on(scope, 'rinc', (el) => {
      const i = +el.dataset.i;
      setReturn(i, Math.min(num(S.issue.items[i].qty_given), Math.floor(S.returns[i] || 0) + 1));
    });
    on(scope, 'rdec', (el) => {
      const i = +el.dataset.i;
      setReturn(i, Math.max(0, Math.ceil(S.returns[i] || 0) - 1));
    });
    on(scope, 'ret', (el) => setReturn(+el.dataset.i, parseNum(el.value), true));
    on(scope, 'sold', (el) => {
      const i = +el.dataset.i;
      const given = num(S.issue.items[i].qty_given);
      const s = Math.max(0, Math.min(given, Math.floor(parseNum(el.value))));
      setReturn(i, given - s);
    });
    on(scope, 'pay-mode', (el) => {
      const m = el.dataset.m;
      S.paidTouched = true;
      if (m === 'full') setPaid(Math.max(0, calc().total));
      else if (m === 'due') setPaid(0);
      else document.querySelector('[data-input="paid"]')?.focus();
      refresh();
    });
    on(scope, 'discard-draft', () => {
      try { localStorage.removeItem(`hk:draft:settle:${S.issue.id}`); } catch { /* ignore */ }
      location.reload();
    });
    on(scope, 'all-sold', () => { navigator.vibrate?.(10); S.issue.items.forEach((_, i) => setReturn(i, 0)); });
    on(scope, 'half-sold', () => { navigator.vibrate?.(10); S.issue.items.forEach((it, i) => setReturn(i, Math.floor(num(it.qty_given) / 2))); });
    on(scope, 'all-return', () => { navigator.vibrate?.(10); S.issue.items.forEach((it, i) => setReturn(i, num(it.qty_given))); });
    on(scope, 'van-chip', (el) => {
      navigator.vibrate?.(10);
      S.van = num(el.dataset.v);
      const inp = document.querySelector('[data-input="van"]');
      if (inp) inp.value = digits(S.van);
      if (!S.paidTouched) setPaid(Math.max(0, calc().total));
      refresh();
    });

    const expense = (key, el) => {
      S[key] = Math.max(0, parseNum(el.value));
      if (!S.paidTouched) setPaid(calc().net); // keep "full payment" in sync until the user edits it
      refresh();
    };
    on(scope, 'van', (el) => expense('van', el));
    on(scope, 'other', (el) => expense('other', el));
    on(scope, 'paid', (el) => {
      S.paid = Math.max(0, parseNum(el.value));
      S.paidTouched = true;
      refresh();
    });
    on(scope, 'full', () => {
      S.paidTouched = true;
      setPaid(calc().total);
      refresh();
    });
    on(scope, 'note', (el) => { S.note = el.value; });
    on(scope, 'save', save);
    on(scope, 'go-home', () => navigate('/home'));
    on(scope, 'delete', async () => {
      const ok = await confirmDialog({ title: t('delete_issue'), text: t('delete_issue_confirm'), yes: t('delete') });
      if (!ok) return;
      await deleteIssue(S.issue.id);
      toast(t('deleted'));
      navigate('/home');
    });
  },
};
