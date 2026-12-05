// মাল দেওয়া — hand goods to a hawker. Saving deducts the pieces from stock.

import { state, uid, putIssue, deleteIssue } from '../db.js';
import { t, money, fmt, digits, parseNum, pick } from '../i18n.js';
import { html, str, raw, icon, avatar, on, toast, openSheet, notFound, confirmDialog } from '../ui.js';
import { navigate, refresh } from '../router.js';
import { stockMap, hawkerProducts, validateIssue, num, sum, todayISO, addDays } from '../calc.js';
import { product, hawker } from './common.js';
import { openHawkerForm, openProductForm } from './forms.js';

let form = null;
let avail = null; // productId → pieces this form may still hand out

const available = (pid) => avail.get(pid)?.stock ?? 0;

function hawkerHandMap() {
  const m = new Map();
  if (!form?.hawker_id) return m;
  for (const p of hawkerProducts(state, form.hawker_id)) m.set(p.product_id, p.inHand);
  return m;
}

function lastHawkerPrice(pid, fallback) {
  if (!form?.hawker_id) return fallback;
  const sorted = [...state.issues]
    .filter((i) => i.hawker_id === form.hawker_id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.created_at || 0) - (a.created_at || 0));
  for (const iss of sorted) {
    const it = (iss.items || []).find((x) => x.product_id === pid);
    if (it && num(it.price) > 0) return num(it.price);
  }
  return fallback;
}

function topQuickProducts() {
  const cutoff = addDays(todayISO(), -30);
  const counts = new Map();
  for (const iss of state.issues) {
    if ((iss.date || '') < cutoff) continue;
    for (const it of iss.items || []) {
      counts.set(it.product_id, (counts.get(it.product_id) || 0) + num(it.qty_given));
    }
  }
  return [...state.products].sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
}

function hawkerFieldHTML() {
  const h = form.hawker_id ? hawker(form.hawker_id) : null;
  const left = str(h
    ? html`${avatar(pick(h))}<span class="picker-text"><b>${pick(h)}</b><small>${h.phone || h.address || ''}</small></span>`
    : html`<span class="picker-ico">${icon('users', 20)}</span><span class="picker-text"><b>${t('pick_hawker')}</b></span>`);
  return raw(left + str(icon('chevron-down', 18)));
}

function renderItems() {
  const box = document.getElementById('issue-items');
  if (!box) return;
  if (!form.items.length) {
    box.innerHTML = str(html`
      <div class="card empty-items">
        <span>${icon('box', 26)}</span>
        <p>${t('no_items_yet')}</p>
      </div>`);
    return refreshTotals();
  }
  const inHand = hawkerHandMap();
  box.innerHTML = str(html`${form.items.map((it, i) => {
    const p = product(it.product_id);
    const a = Math.max(0, available(it.product_id));
    const q = num(it.qty_given);
    const held = inHand.get(it.product_id) || 0;
    return html`
      <div class="item" data-i="${i}">
        <div class="item-top">
          <span class="prod-ico">${icon('box', 20)}</span>
          <span class="item-name">
            <b>${pick(p)}</b>
            <small class="${q > a ? 'warn-txt' : ''}" data-avail>${q > a ? t('stock_warn_give', { g: fmt(a), n: fmt(q) }) : t('stock_avail', { n: fmt(a) })}${held > 0 ? ` · ${t('hawker_holds', { n: fmt(held) })}` : ''}</small>
          </span>
          <button type="button" class="icon-btn sm" data-act="remove" data-i="${i}" aria-label="${t('delete')}">${icon('x', 18)}</button>
        </div>
        <div class="item-ctl">
          <div class="stepper">
            <button type="button" data-act="dec" data-i="${i}" aria-label="−">${icon('minus', 18)}</button>
            <input type="text" inputmode="numeric" value="${digits(q)}" data-input="qty" data-i="${i}" aria-label="${t('qty_label')}">
            <button type="button" data-act="inc" data-i="${i}" aria-label="+">${icon('plus', 18)}</button>
          </div>
          <div class="qty-fast">
            <button type="button" class="chip-btn" data-act="inc-n" data-i="${i}" data-n="5">+${fmt(5)}</button>
            <button type="button" class="chip-btn" data-act="inc-n" data-i="${i}" data-n="10">+${fmt(10)}</button>
          </div>
          <label class="price">
            <i>৳</i>
            <input type="text" inputmode="decimal" value="${digits(it.price)}" data-input="price" data-i="${i}" aria-label="${t('price_per')}">
          </label>
          <b class="item-total" data-line>${money(q * num(it.price))}</b>
        </div>
      </div>`;
  })}`);
  refreshTotals();
}

function refreshTotals() {
  const qty = document.querySelector('[data-total-qty]');
  const val = document.querySelector('[data-total-val]');
  if (!qty || !val) return;
  qty.textContent = fmt(sum(form.items, (it) => it.qty_given));
  val.textContent = money(sum(form.items, (it) => num(it.qty_given) * num(it.price)));
  if (form && !form.id) {
    try {
      localStorage.setItem('hk:draft:issue', JSON.stringify({
        ts: Date.now(), date: form.date, hawker_id: form.hawker_id, items: form.items, note: form.note,
      }));
    } catch { /* ignore */ }
  }
}

function syncRow(i, fromInput = false) {
  const row = document.querySelector(`.item[data-i="${i}"]`);
  if (!row) return refreshTotals();
  const it = form.items[i];
  const q = num(it.qty_given);
  const a = Math.max(0, available(it.product_id));
  const held = hawkerHandMap().get(it.product_id) || 0;
  row.querySelector('[data-line]').textContent = money(q * num(it.price));
  const av = row.querySelector('[data-avail]');
  av.textContent = `${q > a ? t('stock_warn_give', { g: fmt(a), n: fmt(q) }) : t('stock_avail', { n: fmt(a) })}${held > 0 ? ` · ${t('hawker_holds', { n: fmt(held) })}` : ''}`;
  av.classList.toggle('warn-txt', q > a);
  if (!fromInput) row.querySelector('[data-input="qty"]').value = digits(q);
  refreshTotals();
}

function addProduct(pid) {
  const p = product(pid);
  const it = form.items.find((x) => x.product_id === pid);
  if (it) it.qty_given = num(it.qty_given) + 1;
  else form.items.push({ product_id: pid, qty_given: 1, qty_returned: 0, price: lastHawkerPrice(pid, p.sell_price), cost: p.cost_price });
  return true;
}

function openHawkerPicker() {
  const s = openSheet({
    title: t('pick_hawker'),
    body: html`
      <div class="search">
        <span class="search-ico">${icon('search', 18)}</span>
        <input class="input" placeholder="${t('search_hawkers')}" data-input="q" data-autofocus>
      </div>
      <div class="pick-list" data-list></div>
      <button type="button" class="btn dashed block" data-act="new-hawker">${icon('user-plus', 20)}${t('new_hawker')}</button>`,
  });
  const list = s.el.querySelector('[data-list]');
  const draw = (q = '') => {
    const term = q.trim().toLowerCase();
    const rows = state.hawkers.filter((h) => `${h.name} ${h.name_en || ''} ${h.phone || ''}`.toLowerCase().includes(term));
    list.innerHTML = str(rows.length
      ? html`${rows.map((h) => html`
          <button type="button" class="pick ${h.id === form.hawker_id ? 'on' : ''}" data-act="choose" data-id="${h.id}">
            ${avatar(pick(h))}
            <span class="pick-main"><b>${pick(h)}</b><small>${h.phone || t('no_phone')}</small></span>
            ${h.id === form.hawker_id ? icon('check', 20) : ''}
          </button>`)}`
      : html`<p class="muted center pad">${t('no_hawkers')}</p>`);
  };
  on(s.scope, 'q', (el) => draw(el.value));
  on(s.scope, 'choose', (el) => {
    form.hawker_id = el.dataset.id;
    s.close();
    const field = document.querySelector('[data-hawker]');
    if (field) {
      field.innerHTML = str(hawkerFieldHTML());
      field.classList.add('filled');
    }
  });
  on(s.scope, 'new-hawker', () => {
    s.close();
    openHawkerForm({
      onSaved: (h) => {
        if (!h) return;
        form.hawker_id = h.id;
        const field = document.querySelector('[data-hawker]');
        if (field) {
          field.innerHTML = str(hawkerFieldHTML());
          field.classList.add('filled');
        }
      },
    });
  });
  draw();
}

function openProductPicker() {
  if (!state.products.length) {
    toast(t('no_products'), 'err');
    return openProductForm({
      allowOpeningStock: false,
      onSaved: () => {
        avail = stockMap(state, { excludeIssueId: form.id });
        openProductPicker();
      },
    });
  }
  const s = openSheet({
    size: 'tall',
    title: t('add_product'),
    body: html`
      <div class="search">
        <span class="search-ico">${icon('search', 18)}</span>
        <input class="input" placeholder="${t('search_product')}" data-input="q" data-autofocus>
      </div>
      <div class="pick-list" data-list></div>
      <button type="button" class="btn dashed block" data-act="new-product">${icon('plus', 20)}${t('new_product')}</button>`,
    footer: html`
      <div class="sb-info"><small>${t('total')}</small><b data-pick-total>৳০</b></div>
      <button type="button" class="btn primary" data-act="close">${icon('check', 20)}${t('done')}</button>`,
  });
  const list = s.el.querySelector('[data-list]');
  const totalEl = s.el.querySelector('[data-pick-total]');
  let query = '';

  const draw = () => {
    const term = query.trim().toLowerCase();
    const rows = state.products.filter((p) => `${p.name} ${p.name_en || ''}`.toLowerCase().includes(term));
    list.innerHTML = str(rows.length
      ? html`${rows.map((p) => {
          const it = form.items.find((x) => x.product_id === p.id);
          const a = available(p.id);
          return html`
            <div class="pick ${it ? 'on' : ''}">
              <button type="button" class="pick-hit" data-act="toggle" data-id="${p.id}">
                <span class="prod-ico ${a <= 0 ? 'out' : a <= num(p.min_stock) ? 'low' : ''}">${icon('box', 18)}</span>
                <span class="pick-main"><b>${pick(p)}</b><small>${money(p.sell_price)} · ${t('stock_avail', { n: fmt(a) })}</small></span>
              </button>
              ${it ? html`
                <div class="stepper sm">
                  <button type="button" data-act="pdec" data-id="${p.id}" aria-label="−">${icon('minus', 16)}</button>
                  <b>${fmt(it.qty_given)}</b>
                  <button type="button" data-act="pinc" data-id="${p.id}" aria-label="+">${icon('plus', 16)}</button>
                </div>` : html`<span class="pick-add">${icon('plus', 18)}</span>`}
            </div>`;
        })}`
      : html`<p class="muted center pad">${t('no_product_match')}</p>`);
    totalEl.textContent = money(sum(form.items, (it) => num(it.qty_given) * num(it.price)));
  };

  const after = () => { draw(); renderItems(); };

  on(s.scope, 'q', (el) => { query = el.value; draw(); });
  on(s.scope, 'toggle', (el) => {
    const pid = el.dataset.id;
    const i = form.items.findIndex((x) => x.product_id === pid);
    if (i >= 0) form.items.splice(i, 1);
    else addProduct(pid);
    after();
  });
  on(s.scope, 'pinc', (el) => { addProduct(el.dataset.id); after(); });
  on(s.scope, 'pdec', (el) => {
    const i = form.items.findIndex((x) => x.product_id === el.dataset.id);
    if (i < 0) return;
    if (num(form.items[i].qty_given) <= 1) form.items.splice(i, 1);
    else form.items[i].qty_given -= 1;
    after();
  });
  on(s.scope, 'new-product', () => {
    s.close();
    openProductForm({
      allowOpeningStock: false,
      onSaved: (p) => {
        if (p) {
          avail = stockMap(state, { excludeIssueId: form.id });
          addProduct(p.id);
          renderItems();
        }
        openProductPicker();
      },
    });
  });
  draw();
}

let savingIssue = false;
async function save({ another = false } = {}) {
  if (savingIssue) return;
  const errs = validateIssue(state, form, { excludeId: form.id });
  if (errs.length) {
    const e = errs[0];
    const msg =
      e.code === 'hawker' ? t('err_pick_hawker')
      : e.code === 'items' ? t('err_add_item')
      : e.code === 'stock' ? t('err_stock', { name: e.name, n: fmt(e.n) })
      : e.code === 'qty' ? t('err_qty', { name: e.name })
      : e.code === 'price' ? t('err_price', { name: e.name })
      : t('error');
    toast(msg, 'err');
    return;
  }
  savingIssue = true;
  document.querySelectorAll('[data-act="save"], [data-act="save-another"]').forEach((b) => { b.disabled = true; });
  try {
    const isEdit = Boolean(form.id);
    const issue = {
      id: form.id || uid('iss'),
      date: form.date,
      hawker_id: form.hawker_id,
      van_fare: 0,
      other_expense: 0,
      status: 'pending',
      note: form.note || '',
      created_at: form.created_at || Date.now(),
      items: form.items.map((it) => ({
        product_id: it.product_id,
        qty_given: num(it.qty_given),
        qty_returned: 0,
        price: num(it.price),
        cost: num(it.cost ?? product(it.product_id).cost_price),
      })),
    };
    await putIssue(issue);
    if (!isEdit) {
      try { localStorage.removeItem('hk:draft:issue'); } catch { /* ignore */ }
    }
    toast(isEdit ? t('issue_updated') : t('issue_saved'), 'ok', isEdit ? {} : {
      actionLabel: t('undo'),
      onAction: async () => {
        await deleteIssue(issue.id);
        toast(t('undone'));
        refresh();
      },
    });
    if (another && !isEdit) {
      const keepDate = form.date;
      form = { id: null, date: keepDate, hawker_id: '', items: [], note: '' };
      refresh();
    } else {
      navigate('/home');
    }
  } finally {
    savingIssue = false;
    document.querySelectorAll('[data-act="save"], [data-act="save-another"]').forEach((b) => { b.disabled = false; });
  }
}

export default {
  title: (p) => (p.id ? t('issue_edit_title') : t('issue_title')),
  back: () => '/home',
  topActions: (p) => (p.id ? [{ icon: 'trash', act: 'delete', label: t('delete_issue') }] : []),

  render({ id, hawker: hawkerId }) {
    const existing = id ? state.issues.find((i) => i.id === id) : null;
    if (id && !existing) return str(notFound());
    if (existing && existing.status === 'settled') {
      // a settled issue is corrected from its settlement screen
      location.hash = '#/settle/' + id;
      return null;
    }
    let hasDraft = false;
    let draft = null;
    if (!existing && !hawkerId) {
      try {
        const raw = localStorage.getItem('hk:draft:issue');
        if (raw) {
          const d = JSON.parse(raw);
          const fresh = !d?.ts || (Date.now() - d.ts < 86400000);
          if (d && fresh && (d.hawker_id || (Array.isArray(d.items) && d.items.length))) {
            draft = d;
            hasDraft = true;
          }
        }
      } catch { /* ignore */ }
    }
    form = existing
      ? {
          id: existing.id,
          date: existing.date,
          hawker_id: existing.hawker_id,
          items: existing.items.map((it) => ({ ...it })),
          note: existing.note || '',
          created_at: existing.created_at,
        }
      : {
          id: null,
          date: draft?.date || todayISO(),
          hawker_id: state.hawkers.some((h) => h.id === (hawkerId || draft?.hawker_id)) ? (hawkerId || draft?.hawker_id) : '',
          items: Array.isArray(draft?.items) ? draft.items : [],
          note: draft?.note || '',
        };
    avail = stockMap(state, { excludeIssueId: form.id });

    return str(html`
      <div class="issue">
        ${hasDraft ? html`
          <div class="draft-bar">
            <span>${t('draft_found')}</span>
            <button type="button" class="btn sm tonal" data-act="discard-draft">${t('draft_discard')}</button>
          </div>` : ''}
        <section class="card form-card">
          <div class="field-row">
            <label class="field">
              <span class="field-label">${t('field_date')}</span>
              <input class="input" type="date" value="${form.date}" data-change="date">
            </label>
            <div class="field">
              <span class="field-label">${t('field_hawker')}</span>
              <button type="button" class="picker ${form.hawker_id ? 'filled' : ''}" data-act="pick-hawker" data-hawker>${hawkerFieldHTML()}</button>
            </div>
          </div>
          <p class="warn-txt" data-date-warn ${form.date === todayISO() ? 'hidden' : ''}>${t('date_not_today')}</p>
        </section>

        <div class="items" id="issue-items"></div>

        ${state.products.length ? (() => {
          const sorted = topQuickProducts();
          const top8 = sorted.slice(0, 8);
          return html`
            <div class="quick-chips">
              <small class="muted">${t('quick_add_prod')}:</small>
              <div class="chip-wrap">
                ${top8.map((p) => html`<button type="button" class="chip-btn" data-act="quick-add" data-id="${p.id}">+ ${pick(p)}</button>`)}
                ${sorted.length > 8 ? html`<button type="button" class="chip-btn" data-act="add-product">${t('more_btn')}</button>` : ''}
              </div>
            </div>`;
        })() : ''}

        <button type="button" class="btn dashed block" data-act="add-product">${icon('plus', 20)}${t('add_product')}</button>

        <details class="more-box card">
          <summary>${t('more_options')}</summary>
          <label class="field">
            <span class="field-label">${t('f_note')}</span>
            <input class="input" value="${form.note}" data-input="note" placeholder="…">
          </label>
        </details>

        <section class="sticky-bar">
          <div class="sb-info">
            <small>${t('total')} · <span data-total-qty>০</span> ${t('piece')}</small>
            <b data-total-val>৳০</b>
          </div>
          ${!form.id ? html`<button type="button" class="btn tonal sm" data-act="save-another">${t('issue_another')}</button>` : ''}
          <button type="button" class="btn primary" data-act="save">${icon('check', 20)}${form.id ? t('update') : t('save')}</button>
        </section>
      </div>`);
  },

  mount(root, params, scope) {
    renderItems();

    on(scope, 'date', (el) => {
      form.date = el.value;
      const w = root.querySelector('[data-date-warn]');
      if (w) w.hidden = form.date === todayISO();
      refreshTotals();
    });
    on(scope, 'note', (el) => { form.note = el.value; refreshTotals(); });
    on(scope, 'pick-hawker', openHawkerPicker);
    on(scope, 'quick-add', (el) => { navigator.vibrate?.(10); addProduct(el.dataset.id); renderItems(); });
    on(scope, 'add-product', openProductPicker);
    on(scope, 'remove', (el) => { form.items.splice(+el.dataset.i, 1); renderItems(); });
    on(scope, 'inc', (el) => {
      navigator.vibrate?.(10);
      const it = form.items[+el.dataset.i];
      it.qty_given = num(it.qty_given) + 1;
      syncRow(+el.dataset.i);
    });
    on(scope, 'inc-n', (el) => {
      navigator.vibrate?.(10);
      const it = form.items[+el.dataset.i];
      it.qty_given = num(it.qty_given) + num(el.dataset.n);
      syncRow(+el.dataset.i);
    });
    on(scope, 'dec', (el) => {
      navigator.vibrate?.(10);
      const it = form.items[+el.dataset.i];
      it.qty_given = Math.max(1, num(it.qty_given) - 1);
      syncRow(+el.dataset.i);
    });
    on(scope, 'qty', (el) => { form.items[+el.dataset.i].qty_given = parseNum(el.value); syncRow(+el.dataset.i, true); });
    on(scope, 'price', (el) => { form.items[+el.dataset.i].price = parseNum(el.value); syncRow(+el.dataset.i, true); });
    on(scope, 'save', () => save({ another: false }));
    on(scope, 'save-another', () => save({ another: true }));
    on(scope, 'discard-draft', () => {
      try { localStorage.removeItem('hk:draft:issue'); } catch { /* ignore */ }
      form = { id: null, date: todayISO(), hawker_id: '', items: [], note: '' };
      refresh();
    });
    on(scope, 'go-home', () => navigate('/home'));
    on(scope, 'delete', async () => {
      const ok = await confirmDialog({ title: t('delete_issue'), text: t('delete_issue_confirm'), yes: t('delete') });
      if (!ok) return;
      await deleteIssue(form.id);
      toast(t('deleted'));
      navigate('/home');
    });
  },
};
