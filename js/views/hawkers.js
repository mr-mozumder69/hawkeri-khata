// হকার — the hawker list with each one's due, and the full ledger (খাতা).

import { state } from '../db.js';
import { t, money, fmt, fmtDate, pick, toAscii } from '../i18n.js';
import { html, str, icon, avatar, on, emptyState, notFound } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { hawkerDue, hawkerLedger, hawkerProducts, totalDue, sum, num } from '../calc.js';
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
    const totalInHand = sum(products, (p) => p.inHand);
    const totalGiven = sum(products, (p) => p.given);
    const totalSold = sum(products, (p) => p.sold);
    const totalReturned = sum(products, (p) => p.returned);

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

        ${products.length ? html`
          <div class="section-head">
            <h2>${t('hawker_products')}</h2>
            ${totalInHand > 0 ? html`<span class="chip amber">${t('pcs_in_hand', { n: fmt(totalInHand) })}</span>` : ''}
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
