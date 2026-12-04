// স্টক — current stock per product, low-stock alerts and the purchase book.

import { state } from '../db.js';
import { t, money, fmt, fmtDate, pick, categoryName } from '../i18n.js';
import { html, str, icon, on, openSheet, emptyState } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { stockMap, isLowStock, sum, num } from '../calc.js';
import { openProductForm, openStockInForm } from './forms.js';

let tab = 'current';
let query = '';

const statusOf = (e) => (e.totalStock <= 0 ? 'out' : e.totalStock <= num(e.product.min_stock) ? 'low' : 'ok');
const statusText = (st) => t(st === 'out' ? 'stock_out' : st === 'low' ? 'stock_low' : 'stock_ok');

function draw() {
  const box = document.querySelector('[data-list]');
  if (!box) return;

  if (tab === 'current') {
    const term = query.trim().toLowerCase();
    const rows = [...stockMap(state).values()]
      .filter((e) => `${e.product.name} ${e.product.name_en || ''} ${categoryName(e.product.category)}`.toLowerCase().includes(term))
      .sort((a, b) => pick(a.product).localeCompare(pick(b.product), 'bn'));
    box.innerHTML = str(rows.length
      ? html`${rows.map((e) => {
          const st = statusOf(e);
          return html`
            <button type="button" class="row" data-act="open" data-id="${e.product.id}">
              <span class="prod-ico ${st}">${icon('box', 20)}</span>
              <span class="row-main">
                <b>${pick(e.product)}</b>
                <small>${categoryName(e.product.category)} · ${money(e.product.sell_price)}${e.withHawkers > 0 ? ` · ${t('st_hawkers')}: ${fmt(e.withHawkers)}` : ''}</small>
              </span>
              <span class="row-end">
                <b class="qty ${st}">${fmt(e.totalStock)}</b>
                <span class="chip ${st === 'ok' ? 'green' : st === 'low' ? 'amber' : 'red'}">${statusText(st)}</span>
              </span>
            </button>`;
        })}`
      : emptyState({
          ico: 'box',
          title: query ? t('no_product_match') : t('no_products'),
          text: query ? '' : t('no_products_sub'),
          action: query ? '' : html`<button type="button" class="btn primary" data-act="new-product">${icon('plus', 20)}${t('new_product')}</button>`,
        }));
    return;
  }

  const rows = [...state.stockIn].sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || 0) - (a.created_at || 0));
  box.innerHTML = str(rows.length
    ? html`${rows.map((r) => html`
        <button type="button" class="row" data-act="open-purchase" data-id="${r.id}">
          <span class="prod-ico">${icon('truck', 20)}</span>
          <span class="row-main">
            <b>${pick(state.products.find((p) => p.id === r.product_id) || {})}</b>
            <small>${fmtDate(r.date, 'medium')}${r.supplier ? ` · ${r.supplier}` : ''}</small>
          </span>
          <span class="row-end">
            <b class="amount">+${fmt(r.qty)}</b>
            <small>${money(r.qty * num(r.unit_cost) + num(r.transport))}</small>
          </span>
        </button>`)}`
    : emptyState({
        ico: 'truck',
        title: t('no_purchases'),
        action: html`<button type="button" class="btn primary" data-act="stock-in">${icon('plus', 20)}${t('stock_in')}</button>`,
      }));
}

function openProductSheet(pid) {
  const p = state.products.find((x) => x.id === pid);
  if (!p) return;
  const e = stockMap(state).get(pid);
  const st = statusOf(e);
  const s = openSheet({
    title: pick(p),
    body: html`
      <div class="prod-sheet">
        <div class="ps-head">
          <span class="prod-ico lg ${st}">${icon('box', 26)}</span>
          <div><b>${categoryName(p.category)}</b><small>${t('f_min_stock')}: ${fmt(p.min_stock)}</small></div>
          <span class="chip ${st === 'ok' ? 'green' : st === 'low' ? 'amber' : 'red'}">${statusText(st)}</span>
        </div>
        <div class="ps-prices">
          <div><small>${t('f_cost')}</small><b>${money(p.cost_price)}</b></div>
          <div><small>${t('f_sell')}</small><b>${money(p.sell_price)}</b></div>
          <div><small>${t('margin')}</small><b class="ok">${money(p.sell_price - p.cost_price)}</b></div>
        </div>
        <div class="ps-stats">
          <div><small>${t('st_bought')}</small><b>${fmt(e.bought)}</b></div>
          <div><small>${t('st_current')}</small><b>${fmt(Math.max(0, e.stock))}</b></div>
          <div><small>${t('st_hawkers')}</small><b>${fmt(e.withHawkers)}</b></div>
          <div class="cur ${st}"><small>${t('st_total')}</small><b>${fmt(e.totalStock)}</b></div>
        </div>
        <div class="row-2">
          <button type="button" class="btn tonal" data-act="edit">${icon('edit', 18)}${t('edit')}</button>
          <button type="button" class="btn primary" data-act="stock-in">${icon('plus', 18)}${t('stock_in')}</button>
        </div>
      </div>`,
  });
  on(s.scope, 'edit', () => { s.close(); openProductForm({ product: p, onSaved: refresh }); });
  on(s.scope, 'stock-in', () => { s.close(); openStockInForm({ productId: pid, onSaved: refresh }); });
}

export default {
  title: () => t('stock_title'),
  topActions: () => [{ icon: 'plus', act: 'new-product', label: t('new_product') }],

  render({ tab: tb }) {
    tab = tb === 'purchases' ? 'purchases' : 'current';
    query = '';
    const entries = [...stockMap(state).values()];
    const value = sum(entries, (e) => Math.max(0, e.totalStock) * num(e.product.cost_price));
    const lowCount = entries.filter((e) => e.totalStock <= num(e.product.min_stock)).length;

    return str(html`
      <div class="stock">
        <div class="seg">
          <button type="button" class="${tab === 'current' ? 'on' : ''}" data-act="tab" data-tab="current">${t('tab_current')}</button>
          <button type="button" class="${tab === 'purchases' ? 'on' : ''}" data-act="tab" data-tab="purchases">${t('tab_purchases')}</button>
        </div>

        ${tab === 'current' ? html`
          <div class="tiles">
            <div class="tile"><small>${t('total_products')}</small><b>${fmt(entries.length)}</b></div>
            <div class="tile"><small>${t('stock_value')}</small><b>${money(value)}</b></div>
            <div class="tile ${lowCount ? 'warn' : ''}"><small>${t('low_stock_count')}</small><b>${fmt(lowCount)}</b></div>
          </div>` : ''}

        <div class="toolbar">
          ${tab === 'current'
            ? html`<div class="search"><span class="search-ico">${icon('search', 18)}</span><input class="input" placeholder="${t('search_products')}" data-input="q"></div>`
            : html`<p class="muted grow">${t('tab_purchases')}</p>`}
          <button type="button" class="btn tonal sm" data-act="stock-in">${icon('plus', 18)}${t('stock_in')}</button>
        </div>

        <div class="list" data-list></div>
      </div>`);
  },

  mount(root, params, scope) {
    draw();
    on(scope, 'tab', (el) => navigate('/stock/' + el.dataset.tab));
    on(scope, 'q', (el) => { query = el.value; draw(); });
    on(scope, 'open', (el) => openProductSheet(el.dataset.id));
    on(scope, 'open-purchase', (el) => {
      const record = state.stockIn.find((r) => r.id === el.dataset.id);
      if (record) openStockInForm({ record, onSaved: refresh });
    });
    on(scope, 'stock-in', () => openStockInForm({ onSaved: refresh }));
    on(scope, 'new-product', () => openProductForm({ onSaved: refresh }));
  },
};
