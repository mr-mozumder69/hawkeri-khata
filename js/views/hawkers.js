// হকার — the hawker list with each one's due, and the full ledger (খাতা).

import { state, uid, putIssue, deleteIssue, putPayment } from '../db.js';
import { t, money, fmt, digits, parseNum, fmtDate, pick, toAscii } from '../i18n.js';
import { html, str, icon, avatar, on, toast, emptyState, notFound } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { hawkerDue, hawkerLedger, hawkerProducts, buildHawkerSalePlan, todayISO, totalDue, sum, num } from '../calc.js';
import { product } from './common.js';
import { openHawkerForm, openPaymentForm } from './forms.js';

let query = '';

const dueClass = (d) => (d > 0 ? 'due' : d < 0 ? 'adv' : 'ok');
const dueText = (d) => (d > 0 ? t('lg_balance') : d < 0 ? t('advance') : t('cleared'));
const balanceText = (b) => `${t('lg_balance')} ${money(Math.abs(b))}${b < 0 ? ` (${t('advance')})` : ''}`;

function draw() {
  const box = document.querySelector('[data-list]');
  if (!box) return;
  const term = query.trim().toLowerCase();
  const rows = state.hawkers
    .filter((h) => `${h.name} ${h.name_en || ''} ${h.phone || ''} ${h.address || ''}`.toLowerCase().includes(term))
    .map((h) => ({
      h,
      due: hawkerDue(state, h.id),
      inHand: sum(hawkerProducts(state, h.id), (p) => p.inHand),
    }))
    .sort((a, b) => b.due - a.due || b.inHand - a.inHand || pick(a.h).localeCompare(pick(b.h), 'bn'));

  box.innerHTML = str(rows.length
    ? html`${rows.map(({ h, due, inHand }) => html`
        <button type="button" class="row" data-act="open" data-id="${h.id}">
          ${avatar(pick(h))}
          <span class="row-main">
            <b>${pick(h)}</b>
            <small>${h.phone || h.address || t('no_phone')}${inHand > 0 ? ` · ${t('pcs_in_hand', { n: fmt(inHand) })}` : ''}</small>
          </span>
          <span class="row-end">
            <b class="amount ${dueClass(due)}">${money(Math.abs(due))}</b>
            <small class="${dueClass(due)}">${dueText(due)}</small>
          </span>
        </button>`)}`
    : emptyState({
        ico: 'users',
        title: query ? t('no_data') : t('no_hawkers'),
        text: query ? '' : t('no_hawkers_sub'),
        action: query ? '' : html`<button type="button" class="btn primary" data-act="new-hawker">${icon('user-plus', 20)}${t('new_hawker')}</button>`,
      }));
}

export const HawkersView = {
  title: () => t('hawkers_title'),
  topActions: () => [{ icon: 'user-plus', act: 'new-hawker', label: t('new_hawker') }],

  render() {
    query = '';
    const total = totalDue(state);
    return str(html`
      <div class="hawkers">
        <div class="tiles two">
          <div class="tile"><small>${t('total_hawkers')}</small><b>${fmt(state.hawkers.length)}</b></div>
          <div class="tile ${total > 0 ? 'warn' : ''}"><small>${t('due_label')}</small><b>${money(total)}</b></div>
        </div>
        <div class="toolbar">
          <div class="search"><span class="search-ico">${icon('search', 18)}</span><input class="input" placeholder="${t('search_hawkers')}" data-input="q"></div>
          <button type="button" class="btn primary sm" data-act="new-hawker">${icon('user-plus', 18)}${t('new_hawker')}</button>
        </div>
        <div class="list" data-list></div>
      </div>`);
  },

  mount(root, params, scope) {
    draw();
    on(scope, 'q', (el) => { query = el.value; draw(); });
    on(scope, 'open', (el) => navigate('/hawkers/' + el.dataset.id));
    on(scope, 'new-hawker', () => openHawkerForm({ onSaved: refresh }));
    on(scope, 'go-home', () => navigate('/home'));
  },
};

/* ----------------------------------------------------------------- ledger */

const itemsText = (items, settled) => (items || [])
  .map((it) => {
    const name = pick(product(it.product_id));
    if (!settled) return `${name} ×${fmt(it.qty_given)}`;
    const sold = Math.max(0, num(it.qty_given) - num(it.qty_returned));
    return `${name} (${fmt(sold)}/${fmt(it.qty_given)})`;
  })
  .join(', ');

function entryRow(e) {
  if (e.type === 'settlement') {
    const prods = itemsText(e.items, true);
    return html`
      <button type="button" class="entry" data-act="receipt" data-id="${e.id}">
        <span class="e-ico settle">${icon('receipt', 18)}</span>
        <span class="e-main">
          <b>${t('lg_settlement')}</b>
          <small>${fmtDate(e.date, 'medium')} · ${t('pcs', { n: fmt(e.totals.soldQty) })} · ${money(e.totals.soldValue)}</small>
          ${prods ? html`<small class="e-prods">${prods}</small>` : ''}
          ${e.note ? html`<small class="e-note">${e.note}</small>` : ''}
        </span>
        <span class="e-end">
          <b class="dr">${t('lg_debit')} ${money(e.debit)}</b>
          ${e.credit ? html`<b class="cr">${t('lg_credit')} ${money(e.credit)}</b>` : ''}
          <small>${balanceText(e.balance)}</small>
        </span>
      </button>`;
  }
  if (e.type === 'payment') {
    return html`
      <button type="button" class="entry" data-act="pay-edit" data-id="${e.id}">
        <span class="e-ico pay">${icon('banknote', 18)}</span>
        <span class="e-main">
          <b>${t('lg_payment')}</b>
          <small>${fmtDate(e.date, 'medium')}${e.note ? ` · ${e.note}` : ''}</small>
        </span>
        <span class="e-end">
          <b class="cr">${t('lg_credit')} ${money(e.credit)}</b>
          <small>${balanceText(e.balance)}</small>
        </span>
      </button>`;
  }
  const pendProds = itemsText(e.items, false);
  return html`
    <button type="button" class="entry pending" data-act="settle" data-id="${e.id}">
      <span class="e-ico pend">${icon('clock', 18)}</span>
      <span class="e-main">
        <b>${t('lg_pending')}</b>
        <small>${fmtDate(e.date, 'medium')} · ${t('pcs', { n: fmt(e.totals.givenQty) })} · ${money(e.totals.givenValue)}</small>
        ${pendProds ? html`<small class="e-prods">${pendProds}</small>` : ''}
      </span>
      <span class="e-end"><span class="chip amber">${t('settle_now')}</span></span>
    </button>`;
}

export const LedgerView = {
  title: (p) => {
    const h = state.hawkers.find((x) => x.id === p.id);
    return h ? pick(h) : t('ledger');
  },
  back: () => '/hawkers',

  render({ id }) {
    const h = state.hawkers.find((x) => x.id === id);
    if (!h) return str(notFound());
    const due = hawkerDue(state, id);
    const entries = hawkerLedger(state, id).reverse();
    const products = hawkerProducts(state, id);
    const inHandProds = products.filter((p) => p.inHand > 0);
    const totalInHand = sum(products, (p) => p.inHand);
    const totalGiven = sum(products, (p) => p.given);
    const totalSold = sum(products, (p) => p.sold);
    const totalReturned = sum(products, (p) => p.returned);

    // Map latest unit sell price per product from pending issues (fallback to product catalog price)
    const priceOf = new Map();
    for (const iss of state.issues) {
      if (iss.hawker_id !== id || iss.status === 'settled') continue;
      for (const it of iss.items || []) priceOf.set(it.product_id, num(it.price));
    }

    return str(html`
      <div class="ledger-page">
        <section class="card ledger-head">
          <div class="lh-top">
            ${avatar(pick(h), 'xl')}
            <div class="lh-main">
              <h2>${pick(h)}</h2>
              ${h.phone
                ? html`<a class="lh-link" href="tel:${toAscii(h.phone).replace(/[^\d+]/g, '')}">${icon('phone', 15)}${h.phone}</a>`
                : html`<small>${t('no_phone')}</small>`}
              ${h.address ? html`<small>${icon('map-pin', 15)}${h.address}</small>` : ''}
            </div>
            <button type="button" class="icon-btn" data-act="edit" aria-label="${t('edit')}">${icon('edit', 20)}</button>
          </div>
          <div class="lh-due ${dueClass(due)}">
            <small>${t('due_label')}</small>
            <b>${money(Math.abs(due))}</b>
            <span>${dueText(due)}</span>
          </div>
          <div class="lh-actions">
            <button type="button" class="btn primary" data-act="issue">${icon('plus', 18)}${t('give_goods')}</button>
            <button type="button" class="btn tonal" data-act="pay">${icon('banknote', 18)}${t('record_payment')}</button>
          </div>
        </section>

        ${inHandProds.length ? html`
          <div class="section-head">
            <h2>${t('daily_sale')}</h2>
            <span class="chip amber">${t('quick_tag')} · ${t('pcs_in_hand', { n: fmt(totalInHand) })}</span>
          </div>
          <section class="card hs-card" data-sale-box>
            <div class="hs-list">
              ${inHandProds.map((p) => {
                const unitPrice = priceOf.get(p.product_id) ?? num(p.product?.sell_price);
                return html`
                  <div class="hs-row" data-pid="${p.product_id}" data-max="${p.inHand}" data-price="${unitPrice}">
                    <div class="hs-info">
                      <b>${p.product ? pick(p.product) : p.product_id}</b>
                      <small>${t('pcs_in_hand', { n: fmt(p.inHand) })} · ${money(unitPrice)}</small>
                      <small class="hs-left" data-left-text>${t('remaining_pcs', { n: fmt(p.inHand) })}</small>
                    </div>
                    <div class="hs-ctrl">
                      <button type="button" class="step-btn" data-act="sale-step" data-d="-1" aria-label="−">−</button>
                      <input class="input hs-inp" type="text" inputmode="numeric" value="${digits(0)}" data-input="sale-qty">
                      <button type="button" class="step-btn" data-act="sale-step" data-d="1" aria-label="+">+</button>
                    </div>
                  </div>`;
              })}
            </div>
            <div class="row-2 hs-extra">
              <label class="field">
                <span class="field-label">${t('van_fare')}</span>
                <input class="input" type="text" inputmode="numeric" value="${digits(0)}" data-input="sale-van">
              </label>
              <label class="field">
                <span class="field-label">${t('paid')}</span>
                <input class="input" type="text" inputmode="numeric" value="${digits(0)}" data-input="sale-paid">
              </label>
            </div>
            <details class="more-box">
              <summary>${t('more_options')}</summary>
              <div class="row-2 hs-extra">
                <label class="field">
                  <span class="field-label">${t('other_expense')}</span>
                  <input class="input" type="text" inputmode="numeric" value="${digits(0)}" data-input="sale-other">
                </label>
                <label class="field">
                  <span class="field-label">${t('f_note')}</span>
                  <input class="input" type="text" value="" data-input="sale-note" placeholder="…">
                </label>
              </div>
            </details>
            <div class="hs-foot">
              <div>
                <small>${t('today_receivable')}</small>
                <b data-sale-total>${money(0)}</b>
              </div>
              <button type="button" class="btn primary" data-act="save-sale">${icon('check', 18)}${t('save_sale')}</button>
            </div>
          </section>` : ''}

        ${products.length ? html`
          <div class="section-head">
            <h2>${t('hawker_products')}</h2>
          </div>
          <section class="card hp-card">
            <div class="hp-table">
              <div class="hp-row hp-head">
                <span>${t('f_product_name')}</span>
                <span>${t('col_given')}</span>
                <span>${t('col_sold')}</span>
                <span>${t('col_return')}</span>
                <span>${t('col_in_hand')}</span>
              </div>
              ${products.map((p) => html`
                <div class="hp-row">
                  <span>${p.product ? pick(p.product) : p.product_id}</span>
                  <span>${fmt(p.given)}</span>
                  <span class="hp-sold">${fmt(p.sold)}</span>
                  <span>${fmt(p.returned)}</span>
                  <span class="${p.inHand > 0 ? 'hp-hand' : 'muted'}">${fmt(p.inHand)}</span>
                </div>`)}
              ${products.length > 1 ? html`
                <div class="hp-row hp-total">
                  <span>${t('total')}</span>
                  <span>${fmt(totalGiven)}</span>
                  <span>${fmt(totalSold)}</span>
                  <span>${fmt(totalReturned)}</span>
                  <span class="${totalInHand > 0 ? 'hp-hand' : 'muted'}">${fmt(totalInHand)}</span>
                </div>` : ''}
            </div>
          </section>` : ''}

        <div class="section-head">
          <h2>${t('ledger')}</h2>
          ${entries.length ? html`<span class="muted">${t('ledger_sub')}</span>` : ''}
        </div>
        ${entries.length
          ? html`<div class="ledger">${entries.map(entryRow)}</div>`
          : html`<div class="card">${emptyState({ ico: 'list', title: t('no_ledger'), text: t('qa_issue_sub') })}</div>`}
      </div>`);
  },

  mount(root, { id }, scope) {
    const h = state.hawkers.find((x) => x.id === id);
    const updateSaleUI = () => {
      const box = root.querySelector('[data-sale-box]');
      if (!box) return;
      let totalVal = 0;
      box.querySelectorAll('.hs-row').forEach((row) => {
        const max = num(row.dataset.max);
        const price = num(row.dataset.price);
        const inp = row.querySelector('[data-input="sale-qty"]');
        const q = Math.max(0, Math.floor(parseNum(inp.value)));
        const valid = q <= max;
        row.classList.toggle('invalid', !valid);
        row.querySelector('[data-left-text]').textContent = valid
          ? `${t('remaining_pcs', { n: fmt(max - q) })}${q > 0 ? ` · ${money(q * price)}` : ''}`
          : t('err_sale_max', { name: '', n: fmt(max) }).trim();
        if (valid) totalVal += q * price;
      });
      const van = Math.max(0, parseNum(box.querySelector('[data-input="sale-van"]')?.value));
      const other = Math.max(0, parseNum(box.querySelector('[data-input="sale-other"]')?.value));
      const totalEl = box.querySelector('[data-sale-total]');
      if (totalEl) totalEl.textContent = money(Math.max(0, totalVal - van - other));
    };

    on(scope, 'sale-step', (el) => {
      navigator.vibrate?.(10);
      const row = el.closest('.hs-row');
      const inp = row.querySelector('[data-input="sale-qty"]');
      const max = num(row.dataset.max);
      const cur = Math.max(0, Math.floor(parseNum(inp.value)));
      const next = Math.max(0, Math.min(max, cur + num(el.dataset.d)));
      inp.value = digits(next);
      updateSaleUI();
    });
    on(scope, 'sale-qty', () => updateSaleUI());
    on(scope, 'sale-van', () => updateSaleUI());
    on(scope, 'sale-other', () => updateSaleUI());
    let savingSale = false;
    on(scope, 'save-sale', async () => {
      if (savingSale) return;
      const box = root.querySelector('[data-sale-box]');
      if (!box) return;
      const salesMap = {};
      box.querySelectorAll('.hs-row').forEach((row) => {
        salesMap[row.dataset.pid] = Math.floor(parseNum(row.querySelector('[data-input="sale-qty"]').value));
      });
      const van = Math.max(0, parseNum(box.querySelector('[data-input="sale-van"]')?.value));
      const other = Math.max(0, parseNum(box.querySelector('[data-input="sale-other"]')?.value));
      const paid = Math.max(0, parseNum(box.querySelector('[data-input="sale-paid"]')?.value));
      const note = (box.querySelector('[data-input="sale-note"]')?.value || '').trim();
      const plan = buildHawkerSalePlan(state, id, salesMap, { date: todayISO(), van, other, note });
      if (plan.errors.length) {
        const e = plan.errors[0];
        if (e.code === 'empty') return toast(t('err_sale_empty'), 'err');
        const p = product(e.product_id);
        return toast(t('err_sale_max', { name: p ? pick(p) : '', n: fmt(e.max) }), 'err');
      }
      savingSale = true;
      const saveBtn = box.querySelector('[data-act="save-sale"]');
      if (saveBtn) saveBtn.disabled = true;
      try {
        const prevPending = state.issues.filter((iss) => plan.removePendingIds.includes(iss.id)).map((iss) => JSON.parse(JSON.stringify(iss)));
        for (const oldId of plan.removePendingIds) await deleteIssue(oldId);
        const now = Date.now();
        const settledId = uid('iss');
        await putIssue({ id: settledId, created_at: now, settled_at: now, ...plan.settledIssue });
        const createdCarryIds = [];
        for (let idx = 0; idx < (plan.remainingIssues || []).length; idx++) {
          const ri = plan.remainingIssues[idx];
          const carryId = uid('iss');
          createdCarryIds.push(carryId);
          await putIssue({
            id: carryId,
            date: ri.date,
            hawker_id: id,
            van_fare: ri.van_fare || 0,
            other_expense: ri.other_expense || 0,
            status: 'pending',
            note: ri.note || '',
            created_at: now + 1 + idx,
            items: ri.items,
          });
        }
        let payId = null;
        if (paid > 0) {
          payId = uid('pay');
          await putPayment({ id: payId, hawker_id: id, date: todayISO(), amount: paid, issue_id: settledId, note: '', created_at: now + 100 });
        }
        navigator.vibrate?.(10);
        toast(t('sale_saved'), 'ok', {
          actionLabel: t('undo'),
          onAction: async () => {
            await deleteIssue(settledId);
            for (const cid of createdCarryIds) await deleteIssue(cid);
            for (const oldIss of prevPending) await putIssue(oldIss);
            toast(t('undone'));
            refresh();
          },
        });
        refresh();
      } finally {
        savingSale = false;
        if (saveBtn) saveBtn.disabled = false;
      }
    });

    on(scope, 'issue', () => navigate('/issue?hawker=' + id));
    on(scope, 'pay', () => openPaymentForm({ hawker: h, onSaved: refresh }));
    on(scope, 'pay-edit', (el) => {
      const payment = state.payments.find((p) => p.id === el.dataset.id);
      if (payment) openPaymentForm({ hawker: h, payment, onSaved: refresh });
    });
    on(scope, 'edit', () => openHawkerForm({ hawker: h, onSaved: (rec) => (rec ? refresh() : navigate('/hawkers')) }));
    on(scope, 'receipt', (el) => navigate('/receipt/' + el.dataset.id));
    on(scope, 'settle', (el) => navigate('/settle/' + el.dataset.id));
    on(scope, 'go-home', () => navigate('/hawkers'));
  },
};
