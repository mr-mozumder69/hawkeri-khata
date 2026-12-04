// হিসাব রশিদ — a clean summary of a settlement, shareable with the hawker.

import { state } from '../db.js';
import { t, money, fmt, fmtDate, fmtDateTime, pick } from '../i18n.js';
import { html, str, icon, avatar, on, notFound } from '../ui.js';
import { navigate } from '../router.js';
import { issueTotals, paymentsForIssue, previousDue, pendingIssues, sum, num } from '../calc.js';
import { product, hawker } from './common.js';
import { takeFresh } from './settle.js';

const leftLabel = (left) => (left < 0 ? t('advance_left') : t('due_left'));

function receiptText(issue, tt, paid, prev, left) {
  const h = hawker(issue.hawker_id);
  const L = [];
  L.push(`${t('app_name')} — ${t('receipt_title')}`);
  L.push(`${pick(h)} · ${fmtDate(issue.date, 'medium')}`);
  L.push('————————————');
  for (const it of issue.items) {
    const sold = num(it.qty_given) - num(it.qty_returned);
    L.push(`${pick(product(it.product_id))}: ${fmt(it.qty_given)} ${t('col_given')}, ${fmt(it.qty_returned)} ${t('col_return')}, ${fmt(sold)} ${t('col_sold')} = ${money(sold * num(it.price))}`);
  }
  L.push('————————————');
  L.push(`${t('sales_amount')}: ${money(tt.soldValue)}`);
  if (tt.van) L.push(`${t('van_fare')}: −${money(tt.van)}`);
  if (tt.other) L.push(`${t('other_expense')}: −${money(tt.other)}`);
  L.push(`${t('today_receivable')}: ${money(tt.net)}`);
  if (prev) L.push(`${t('prev_due')}: ${money(prev)}`);
  L.push(`${t('total_receivable')}: ${money(prev + tt.net)}`);
  L.push(`${t('paid')}: ${money(paid)}`);
  L.push(`${leftLabel(left)}: ${money(Math.abs(left))}`);
  if (issue.note) L.push(`${t('f_note')}: ${issue.note}`);
  return L.join('\n');
}

export default {
  title: () => t('receipt_title'),
  back: () => '/home',

  render({ id }) {
    const issue = state.issues.find((i) => i.id === id && i.status === 'settled');
    if (!issue) return str(notFound());

    const fresh = takeFresh(id);
    const h = hawker(issue.hawker_id);
    const tt = issueTotals(issue);
    const paid = sum(paymentsForIssue(state, issue.id), (p) => p.amount);
    const prev = previousDue(state, issue);
    const left = prev + tt.net - paid;
    const cls = left > 0 ? 'due' : left < 0 ? 'adv' : 'clear';

    const nextPending = pendingIssues(state)[0];

    return str(html`
      <div class="receipt">
        <section class="card receipt-card">
          <div class="receipt-top ${fresh ? 'pop' : ''}">
            <div class="ok-ring">${icon('check', 30)}</div>
            <h2>${fresh ? t('settled_ok') : t('receipt_title')}</h2>
            <p>${fresh ? t('settled_ok_sub') : fmtDateTime(issue.settled_at)}</p>
          </div>

          <div class="receipt-who">
            ${avatar(pick(h), 'lg')}
            <div><b>${pick(h)}</b><small>${fmtDate(issue.date, 'long')}</small></div>
          </div>

          <div class="r-table">
            <div class="r-row r-head">
              <span>${t('f_product_name')}</span><span>${t('col_given')}</span><span>${t('col_return')}</span><span>${t('col_sold')}</span><span>${t('total')}</span>
            </div>
            ${issue.items.map((it) => {
              const sold = num(it.qty_given) - num(it.qty_returned);
              return html`
                <div class="r-row">
                  <span>${pick(product(it.product_id))}</span>
                  <span>${fmt(it.qty_given)}</span>
                  <span>${fmt(it.qty_returned)}</span>
                  <span><b>${fmt(sold)}</b></span>
                  <span>${money(sold * num(it.price))}</span>
                </div>`;
            })}
          </div>

          <div class="r-sums">
            <div class="cl"><span>${t('sales_amount')}</span><b>${money(tt.soldValue)}</b></div>
            ${tt.van ? html`<div class="cl"><span>${t('van_fare')}</span><b class="neg">−${money(tt.van)}</b></div>` : ''}
            ${tt.other ? html`<div class="cl"><span>${t('other_expense')}</span><b class="neg">−${money(tt.other)}</b></div>` : ''}
            <div class="cl strong"><span>${t('today_receivable')}</span><b>${money(tt.net)}</b></div>
            ${prev ? html`<div class="cl"><span>${t('prev_due')}</span><b>${money(prev)}</b></div>` : ''}
            <div class="cl total"><span>${t('total_receivable')}</span><b>${money(prev + tt.net)}</b></div>
            <div class="cl"><span>${t('paid')}</span><b class="ok">${money(paid)}</b></div>
          </div>

          <div class="r-due ${cls}">
            <span>${leftLabel(left)}</span>
            <b>${money(Math.abs(left))}</b>
            ${left === 0 ? html`<small>${icon('check', 14)}${t('no_due')}</small>` : ''}
          </div>
          ${issue.note ? html`<p class="r-note">${icon('file-text', 16)}${issue.note}</p>` : ''}
        </section>

        <div class="receipt-actions">
          ${nextPending ? html`<button type="button" class="btn primary block" data-act="next-hawker" data-id="${nextPending.id}">${icon('arrow-right', 20)}${t('next_hawker')}</button>` : ''}
          <button type="button" class="btn ${nextPending ? 'tonal' : 'primary'} block" data-act="share">${icon('share', 20)}${t('send_hawker')}</button>
          <div class="row-2">
            <button type="button" class="btn tonal" data-act="ledger">${icon('list', 20)}${t('view_ledger')}</button>
            <button type="button" class="btn tonal" data-act="edit">${icon('edit', 20)}${t('edit_settlement')}</button>
          </div>
          <button type="button" class="btn ghost block" data-act="home">${t('back_home')}</button>
        </div>
      </div>`);
  },

  mount(root, params, scope) {
    const issue = state.issues.find((i) => i.id === params.id);
    on(scope, 'next-hawker', (el) => navigate('/settle/' + el.dataset.id));
    on(scope, 'share', () => {
      if (!issue) return;
      const tt = issueTotals(issue);
      const paid = sum(paymentsForIssue(state, issue.id), (p) => p.amount);
      const prev = previousDue(state, issue);
      const text = receiptText(issue, tt, paid, prev, prev + tt.net - paid);
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
    });
    on(scope, 'ledger', () => navigate('/hawkers/' + issue.hawker_id));
    on(scope, 'edit', () => navigate('/settle/' + issue.id));
    on(scope, 'home', () => navigate('/home'));
    on(scope, 'go-home', () => navigate('/home'));
  },
};
