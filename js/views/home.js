// হোম — today's summary, the two daily actions, pending settlements, low stock.

import { state, saveSettings } from '../db.js';
import { t, money, fmt, fmtDate, relDay, pick } from '../i18n.js';
import { html, str, icon, logo, avatar, on, countUp, emptyState } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { issueTotals, totalDue, lowStockList, sum, todayISO, addDays, pendingIssues } from '../calc.js';
import { hawker } from './common.js';
import { openProductForm, openHawkerForm, openStockInForm } from './forms.js';

const pendingRow = (issue) => {
  const tt = issueTotals(issue);
  return html`
    <button type="button" class="row" data-act="open-hawker" data-id="${issue.hawker_id}">
      ${avatar(pick(hawker(issue.hawker_id)))}
      <span class="row-main">
        <b>${pick(hawker(issue.hawker_id))}</b>
        <small>${t('pcs', { n: fmt(tt.givenQty) })} · ${t('items_n', { n: fmt(issue.items.length) })} · ${money(tt.givenValue)}</small>
      </span>
      <span class="row-end">
        <span class="chip amber">${t('settle_now')}</span>
        <small>${relDay(issue.date)}</small>
      </span>
    </button>`;
};

const settledRow = (issue) => {
  const tt = issueTotals(issue);
  const paid = sum(state.payments.filter((p) => p.issue_id === issue.id), (p) => p.amount);
  return html`
    <button type="button" class="row" data-act="open-receipt" data-id="${issue.id}">
      ${avatar(pick(hawker(issue.hawker_id)))}
      <span class="row-main">
        <b>${pick(hawker(issue.hawker_id))}</b>
        <small>${t('kpi_sales')} ${money(tt.soldValue)} · ${t('paid')} ${money(paid)}</small>
      </span>
      <span class="row-end">
        <b class="amount ok">${money(tt.net)}</b>
        <small>${icon('check', 13)}${t('done')}</small>
      </span>
    </button>`;
};

export default {
  brand: true,
  title: () => t('app_name'),
  topActions: () => [{ icon: 'settings', act: 'settings', label: t('settings_title') }],

  render() {
    const today = todayISO();
    const todays = state.issues.filter((i) => i.date === today);
    const settled = todays.filter((i) => i.status === 'settled');
    const pending = pendingIssues(state);
    const sales = sum(settled, (i) => issueTotals(i).soldValue);
    const given = sum(todays, (i) => issueTotals(i).givenValue);
    const collected = sum(state.payments.filter((p) => p.date === today), (p) => p.amount);
    const due = totalDue(state);
    const yesterday = sum(
      state.issues.filter((i) => i.date === addDays(today, -1) && i.status === 'settled'),
      (i) => issueTotals(i).soldValue,
    );
    const low = lowStockList(state).slice(0, 5);
    const fresh = !state.products.length && !state.hawkers.length;

    let trend = '';
    if (yesterday > 0 && sales > 0) {
      const p = Math.round(((sales - yesterday) / yesterday) * 100);
      if (p !== 0) {
        trend = html`
          <span class="trend ${p > 0 ? 'up' : 'down'}">
            ${icon(p > 0 ? 'trending-up' : 'trending-down', 15)}
            ${t(p > 0 ? 'trend_up' : 'trend_down', { p: fmt(Math.abs(p)) })}
          </span>`;
      }
    }

    return str(html`
      ${state.settings.demo && state.settings.demoBanner ? html`
        <div class="banner">
          <span class="banner-ico">${icon('info', 20)}</span>
          <span class="banner-text"><b>${t('demo_banner_title')}</b><small>${t('demo_banner_text')}</small></span>
          <button type="button" class="btn sm tonal" data-act="settings">${t('demo_banner_btn')}</button>
          <button type="button" class="icon-btn sm" data-act="dismiss-demo" aria-label="${t('close')}">${icon('x', 18)}</button>
        </div>` : ''}

      <div class="home">
        <div class="home-main">
          <section class="hero">
            <div class="hero-head">
              <div>
                <div class="hero-label">${t('today_sales')}</div>
                <div class="hero-amount" data-countup="${sales}">${money(sales)}</div>
              </div>
              <div class="hero-date">${icon('calendar', 15)}<span>${fmtDate(today, 'long')}</span></div>
            </div>
            ${trend}
            <div class="hero-stats">
              <div class="hs"><span>${t('stat_given')}</span><b>${money(given)}</b></div>
              <div class="hs"><span>${t('stat_collected')}</span><b>${money(collected)}</b></div>
              <div class="hs"><span>${t('stat_total_due')}</span><b>${money(due)}</b></div>
            </div>
          </section>

          <div class="quick">
            <button type="button" class="quick-btn primary" data-act="issue">
              <span class="qb-ico">${icon('plus', 24)}</span>
              <span class="qb-text"><b>${t('qa_issue')}</b><small>${t('qa_issue_sub')}</small></span>
            </button>
            <button type="button" class="quick-btn accent" data-act="settle">
              <span class="qb-ico">
                ${icon('receipt', 24)}
                ${pending.length ? html`<span class="badge">${fmt(pending.length)}</span>` : ''}
              </span>
              <span class="qb-text"><b>${t('qa_settle')}</b><small>${t('qa_settle_sub')}</small></span>
            </button>
          </div>

          ${fresh ? html`
            <section class="card welcome">
              <div class="welcome-ico">${logo(56)}</div>
              <h2>${t('welcome_title')}</h2>
              <p>${t('welcome_text')}</p>
              <div class="steps">
                <button type="button" class="step" data-act="new-product"><i>${fmt(1)}</i><span>${t('step_products')}</span>${icon('chevron-right', 18)}</button>
                <button type="button" class="step" data-act="new-hawker"><i>${fmt(2)}</i><span>${t('step_hawkers')}</span>${icon('chevron-right', 18)}</button>
                <button type="button" class="step" data-act="issue"><i>${fmt(3)}</i><span>${t('step_issue')}</span>${icon('chevron-right', 18)}</button>
              </div>
            </section>` : ''}

          <section class="section">
            <div class="section-head">
              <h2>${t('pending_title')}</h2>
              ${pending.length ? html`<span class="chip amber">${t('count_n', { n: fmt(pending.length) })}</span>` : ''}
            </div>
            ${pending.length ? html`
              <div class="list">${pending.slice(0, 6).map(pendingRow)}</div>
              ${pending.length > 6 ? html`<button type="button" class="link" data-act="settle">${t('view_all')}</button>` : ''}
            ` : html`
              <div class="card ok-card">
                <span class="ok-ico">${icon('check', 20)}</span>
                <span><b>${t('all_settled')}</b><small>${t('all_settled_sub')}</small></span>
              </div>`}
          </section>
        </div>

        <div class="home-side">
          ${settled.length ? html`
            <section class="section">
              <div class="section-head"><h2>${t('settled_today_title')}</h2></div>
              <div class="list">${settled.map(settledRow)}</div>
            </section>` : ''}

          ${low.length ? html`
            <section class="section">
              <div class="section-head">
                <h2>${t('low_stock_title')}</h2>
                <button type="button" class="link" data-act="stock">${t('view_all')}</button>
              </div>
              <div class="list">
                ${low.map((e) => html`
                  <div class="row static">
                    <span class="prod-ico ${e.stock <= 0 ? 'out' : 'low'}">${icon('box', 20)}</span>
                    <span class="row-main">
                      <b>${pick(e.product)}</b>
                      <small class="${e.stock <= 0 ? 'danger' : ''}">${t('only_left', { n: fmt(Math.max(0, e.stock)) })}</small>
                    </span>
                    <button type="button" class="btn sm tonal" data-act="stock-in" data-id="${e.product.id}">${t('stock_in')}</button>
                  </div>`)}
              </div>
            </section>` : ''}

          ${!settled.length && !low.length && !fresh ? html`
            <section class="section">
              <div class="card">${emptyState({ ico: 'inbox', title: t('no_data'), text: t('qa_issue_sub') })}</div>
            </section>` : ''}
        </div>
      </div>`);
  },

  mount(root, params, scope) {
    on(scope, 'settings', () => navigate('/settings'));
    on(scope, 'issue', () => navigate('/issue'));
    on(scope, 'settle', () => navigate('/settle'));
    on(scope, 'stock', () => navigate('/stock'));
    on(scope, 'open-hawker', (el) => navigate('/hawkers/' + el.dataset.id));
    on(scope, 'open-settle', (el) => navigate('/settle/' + el.dataset.id));
    on(scope, 'open-receipt', (el) => navigate('/receipt/' + el.dataset.id));
    on(scope, 'stock-in', (el) => openStockInForm({ productId: el.dataset.id, onSaved: refresh }));
    on(scope, 'new-product', () => openProductForm({ onSaved: refresh }));
    on(scope, 'new-hawker', () => openHawkerForm({ onSaved: refresh }));
    on(scope, 'dismiss-demo', async () => {
      await saveSettings({ demoBanner: false });
      refresh();
    });
    on(scope, 'go-home', () => navigate('/home'));

    const amount = root.querySelector('[data-countup]');
    countUp(amount, Number(amount?.dataset.countup || 0), money);
  },
};
