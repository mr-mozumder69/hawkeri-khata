// রিপোর্ট — sales, profit, collection, top hawkers, product performance, export & share.

import { state } from '../db.js';
import { t, money, fmt, compact, fmtDate, weekdayShort, pick } from '../i18n.js';
import { html, str, icon, avatar, on, toast, download, emptyState } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { buildReport, lastNDays, rangeFor, paymentsForIssue, sum, num, todayISO } from '../calc.js';
import { product, hawker } from './common.js';

const PERIODS = ['today', 'week', 'month', 'all'];
const PERIOD_KEY = { today: 'p_today', week: 'p_week', month: 'p_month', all: 'p_all' };

let period = 'week';
let tab = 'hawkers';

function currentReport() {
  const today = todayISO();
  const { from, to } = rangeFor(period, today);
  const r = buildReport(state, from, to);
  const rangeText = period === 'all' ? t('p_all') : from === to ? fmtDate(from, 'long') : t('from_to', { from: fmtDate(from, 'short'), to: fmtDate(to, 'short') });
  return { ...r, rangeText, today };
}

function hawkerRows(r) {
  const top = r.byHawker[0]?.sales || 1;
  return html`${r.byHawker.map((x, i) => html`
    <button type="button" class="rep-row" data-act="open-hawker" data-id="${x.hawker.id}">
      <span class="rank ${i === 0 ? 'first' : ''}">${fmt(i + 1)}</span>
      ${avatar(pick(x.hawker))}
      <span class="rep-main">
        <b>${pick(x.hawker)}</b>
        <small>${t('sales_count', { n: fmt(x.count) })} · ${t('pcs', { n: fmt(x.soldQty) })}</small>
        <span class="meter"><i style="width:${Math.max(4, Math.round((x.sales / top) * 100))}%"></i></span>
      </span>
      <span class="rep-end">
        <b>${money(x.sales)}</b>
        <small class="ok">${t('kpi_profit')} ${money(x.profit)}</small>
      </span>
    </button>`)}`;
}

function productRows(r) {
  const top = r.byProduct[0]?.sales || 1;
  return html`${r.byProduct.map((x) => {
    const rate = x.given ? Math.round((x.returned / x.given) * 100) : 0;
    return html`
      <div class="rep-row static">
        <span class="prod-ico">${icon('box', 18)}</span>
        <span class="rep-main">
          <b>${pick(x.product)}</b>
          <small>${t('col_sold_qty')}: ${fmt(x.sold)} · ${t('col_return_rate')}: ${fmt(rate)}%</small>
          <span class="meter"><i style="width:${Math.max(4, Math.round((x.sales / top) * 100))}%"></i></span>
        </span>
        <span class="rep-end">
          <b>${money(x.sales)}</b>
          <small class="ok">${t('kpi_profit')} ${money(x.profit)}</small>
        </span>
      </div>`;
  })}`;
}

function exportCsv(r) {
  const rows = [[
    t('field_date'), t('field_hawker'), t('f_product_name'), t('col_given'), t('col_return'), t('col_sold'),
    t('price_per'), t('total'), t('van_fare'), t('other_expense'), t('paid'),
  ]];
  let total = 0;
  const issues = state.issues
    .filter((i) => i.status === 'settled' && i.date >= r.from && i.date <= r.to)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const iss of issues) {
    const paid = sum(paymentsForIssue(state, iss.id), (p) => p.amount);
    iss.items.forEach((it, idx) => {
      const sold = num(it.qty_given) - num(it.qty_returned);
      const amount = sold * num(it.price);
      total += amount;
      rows.push([
        iss.date, pick(hawker(iss.hawker_id)), pick(product(it.product_id)),
        num(it.qty_given), num(it.qty_returned), sold, num(it.price), amount,
        idx === 0 ? num(iss.van_fare) : '', idx === 0 ? num(iss.other_expense) : '', idx === 0 ? paid : '',
      ]);
    });
  }
  rows.push([]);
  rows.push([t('total'), '', '', '', '', '', '', total]);
  const csv = '\uFEFF' + rows.map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(`hawkeri-khata-report-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8');
  toast(t('export_done'));
}

function shareWhatsApp(r) {
  const s = r.summary;
  const lines = [
    `${t('app_name')} — ${t('reports_title')}`,
    r.rangeText,
    '————————————',
    `${t('kpi_sales')}: ${money(s.sales)}`,
    `${t('kpi_profit')}: ${money(s.profit)}`,
    `${t('kpi_collected')}: ${money(s.collected)}`,
    `${t('kpi_expense')}: ${money(s.expenses)}`,
    t('sales_count', { n: fmt(s.count) }),
  ];
  window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
}

export default {
  title: () => t('reports_title'),

  render() {
    const r = currentReport();
    const s = r.summary;
    const days = lastNDays(state, 7, r.today);
    const max = Math.max(1, ...days.map((d) => d.sales));
    const empty = s.count === 0;

    return str(html`
      <div class="reports">
        <div class="print-only print-head">
          <h1>${t('print_header')}</h1>
          <p>${r.rangeText} · ${t('generated_at')}: ${fmtDate(r.today, 'long')}</p>
        </div>

        <div class="seg no-print">
          ${PERIODS.map((p) => html`<button type="button" class="${period === p ? 'on' : ''}" data-act="period" data-p="${p}">${t(PERIOD_KEY[p])}</button>`)}
        </div>
        <p class="range no-print">${r.rangeText} · ${t('sales_count', { n: fmt(s.count) })}</p>

        <div class="kpis">
          <div class="kpi"><small>${t('kpi_sales')}</small><b>${money(s.sales)}</b></div>
          <div class="kpi pos"><small>${t('kpi_profit')}</small><b>${money(s.profit)}</b></div>
          <div class="kpi"><small>${t('kpi_collected')}</small><b>${money(s.collected)}</b></div>
          <div class="kpi"><small>${t('kpi_expense')}</small><b>${money(s.expenses)}</b></div>
        </div>

        <section class="card chart-card">
          <h3>${t('chart_7days')}</h3>
          <div class="bars">
            ${days.map((d) => html`
              <div class="bar ${d.date === r.today ? 'today' : ''}" title="${fmtDate(d.date, 'medium')}: ${money(d.sales)}">
                <span class="bar-val">${d.sales ? compact(d.sales) : ''}</span>
                <span class="bar-track"><i style="height:${d.sales ? Math.max(6, Math.round((d.sales / max) * 100)) : 0}%"></i></span>
                <span class="bar-day">${weekdayShort(d.date)}</span>
              </div>`)}
          </div>
        </section>

        ${empty ? html`<div class="card">${emptyState({ ico: 'chart', title: t('no_report'), text: t('no_report_sub') })}</div>` : html`
          <div class="seg no-print">
            <button type="button" class="${tab === 'hawkers' ? 'on' : ''}" data-act="tab" data-tab="hawkers">${t('tab_hawkers')}</button>
            <button type="button" class="${tab === 'products' ? 'on' : ''}" data-act="tab" data-tab="products">${t('tab_products')}</button>
          </div>
          <section class="section">
            <div class="section-head"><h2>${tab === 'hawkers' ? t('top_hawkers') : t('product_perf')}</h2></div>
            <div class="list">${tab === 'hawkers' ? hawkerRows(r) : productRows(r)}</div>
          </section>`}

        <div class="export-row no-print">
          <button type="button" class="btn tonal" data-act="excel" ${empty ? 'disabled' : ''}>${icon('file-text', 18)}${t('export_excel')}</button>
          <button type="button" class="btn tonal" data-act="print">${icon('printer', 18)}${t('export_pdf')}</button>
          <button type="button" class="btn tonal" data-act="wa" ${empty ? 'disabled' : ''}>${icon('share', 18)}${t('share_wa')}</button>
        </div>
        <p class="muted center small no-print">${t('profit_note')}</p>
      </div>`);
  },

  mount(root, params, scope) {
    on(scope, 'period', (el) => { period = el.dataset.p; refresh(); });
    on(scope, 'tab', (el) => { tab = el.dataset.tab; refresh(); });
    on(scope, 'open-hawker', (el) => navigate('/hawkers/' + el.dataset.id));
    on(scope, 'excel', () => exportCsv(currentReport()));
    on(scope, 'print', () => window.print());
    on(scope, 'wa', () => shareWhatsApp(currentReport()));
  },
};
