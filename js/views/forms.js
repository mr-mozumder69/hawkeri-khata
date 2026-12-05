// Reusable bottom-sheet forms: hawker, product, stock-in (purchase) and payment.

import {
  state, uid, putHawker, deleteHawker, hawkerInUse,
  putProduct, deleteProduct, productInUse, putStockIn, deleteStockIn,
  putPayment, deletePayment,
} from '../db.js';
import { t, digits, parseNum, money, fmt, CATEGORIES, categoryName, pick } from '../i18n.js';
import { html, str, icon, openSheet, on, toast, confirmDialog } from '../ui.js';
import { todayISO } from '../calc.js';

const val = (s, name) => s.el.querySelector(`[name="${name}"]`).value.trim();

/* ----------------------------------------------------------------- hawker */

export function openHawkerForm({ hawker = null, onSaved } = {}) {
  const s = openSheet({
    title: hawker ? t('hawker_edit') : t('hawker_new'),
    body: html`
      <form class="form" data-submit="save" autocomplete="off">
        <label class="field">
          <span class="field-label">${t('f_name')} <em>*</em></span>
          <input class="input" name="name" value="${hawker?.name || ''}" data-autofocus placeholder="${t('f_name')}">
        </label>
        <label class="field">
          <span class="field-label">${t('f_phone')}</span>
          <input class="input" name="phone" type="tel" inputmode="tel" value="${hawker?.phone || ''}" placeholder="০১৭১১-০০০০০০">
        </label>
        <label class="field">
          <span class="field-label">${t('f_address')}</span>
          <input class="input" name="address" value="${hawker?.address || ''}" placeholder="${t('f_address')}">
        </label>
        ${hawker ? html`<button type="button" class="btn danger-ghost" data-act="delete">${icon('trash', 18)}${t('delete_hawker')}</button>` : ''}
      </form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${t('save')}</button>`,
  });

  on(s.scope, 'save', async () => {
    const name = val(s, 'name');
    if (!name) {
      toast(t('err_name'), 'err');
      s.el.querySelector('[name=name]').focus();
      return;
    }
    const rec = {
      ...(hawker || { id: uid('h'), name_en: '', created_at: Date.now() }),
      name,
      phone: val(s, 'phone'),
      address: val(s, 'address'),
    };
    await putHawker(rec);
    s.close();
    toast(t('hawker_saved'));
    onSaved && onSaved(rec);
  });

  if (hawker) {
    on(s.scope, 'delete', async () => {
      if (hawkerInUse(hawker.id)) return toast(t('delete_hawker_blocked'), 'err');
      const ok = await confirmDialog({ title: t('delete_hawker'), text: pick(hawker), yes: t('delete') });
      if (!ok) return;
      await deleteHawker(hawker.id);
      s.close();
      toast(t('deleted'));
      onSaved && onSaved(null);
    });
  }
  return s;
}

/* ---------------------------------------------------------------- product */

export function openProductForm({ product = null, onSaved, allowOpeningStock = true } = {}) {
  const s = openSheet({
    title: product ? t('product_edit') : t('product_new'),
    body: html`
      <form class="form" data-submit="save" autocomplete="off">
        <label class="field">
          <span class="field-label">${t('f_product_name')} <em>*</em></span>
          <input class="input" name="name" value="${product?.name || ''}" data-autofocus placeholder="${t('f_product_name')}">
        </label>
        <label class="field">
          <span class="field-label">${t('f_category')}</span>
          <select class="input" name="category">
            ${CATEGORIES.map((c) => html`<option value="${c}" ${product?.category === c ? 'selected' : ''}>${categoryName(c)}</option>`)}
          </select>
        </label>
        <div class="field-row">
          <label class="field">
            <span class="field-label">${t('f_cost')}</span>
            <input class="input" name="cost" inputmode="decimal" value="${digits(product?.cost_price ?? '')}" placeholder="০" data-input="margin">
          </label>
          <label class="field">
            <span class="field-label">${t('f_sell')}</span>
            <input class="input" name="sell" inputmode="decimal" value="${digits(product?.sell_price ?? '')}" placeholder="০" data-input="margin">
          </label>
        </div>
        <p class="field-hint" data-margin></p>
        <div class="${product ? '' : 'field-row'}">
          <label class="field">
            <span class="field-label">${t('f_min_stock')}</span>
            <input class="input" name="min" inputmode="numeric" value="${digits(product?.min_stock ?? 10)}" placeholder="১০">
          </label>
          ${product ? '' : allowOpeningStock ? html`
            <label class="field">
              <span class="field-label">${t('f_init_stock')}</span>
              <input class="input" name="initStock" inputmode="numeric" value="" placeholder="০">
            </label>` : ''}
        </div>
        <p class="field-hint">${t('f_min_stock_hint')}</p>
        ${product ? html`<button type="button" class="btn danger-ghost" data-act="delete">${icon('trash', 18)}${t('delete_product')}</button>` : ''}
      </form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${t('save')}</button>`,
  });

  const margin = () => {
    const m = parseNum(val(s, 'sell')) - parseNum(val(s, 'cost'));
    s.el.querySelector('[data-margin]').textContent = `${t('margin')}: ${money(m)}`;
  };
  on(s.scope, 'margin', margin);
  margin();

  on(s.scope, 'save', async () => {
    const name = val(s, 'name');
    if (!name) {
      toast(t('err_product_name'), 'err');
      s.el.querySelector('[name=name]').focus();
      return;
    }
    const rec = {
      ...(product || { id: uid('p'), created_at: Date.now() }),
      name,
      // a renamed product should show the new name in both languages
      name_en: product && product.name === name ? product.name_en || '' : '',
      category: val(s, 'category'),
      cost_price: Math.max(0, parseNum(val(s, 'cost'))),
      sell_price: Math.max(0, parseNum(val(s, 'sell'))),
      min_stock: Math.max(0, Math.round(parseNum(val(s, 'min')))),
    };
    await putProduct(rec);
    if (!product) {
      const initQty = allowOpeningStock ? Math.max(0, Math.round(parseNum(val(s, 'initStock')))) : 0;
      if (initQty > 0) {
        await putStockIn({
          id: uid('si'),
          date: todayISO(),
          product_id: rec.id,
          qty: initQty,
          unit_cost: rec.cost_price,
          transport: 0,
          supplier: '',
          note: '',
          created_at: Date.now(),
        });
      }
    }
    s.close();
    toast(t('product_saved'));
    onSaved && onSaved(rec);
  });

  if (product) {
    on(s.scope, 'delete', async () => {
      if (productInUse(product.id)) return toast(t('delete_product_blocked'), 'err');
      const ok = await confirmDialog({ title: t('delete_product'), text: pick(product), yes: t('delete') });
      if (!ok) return;
      await deleteProduct(product.id);
      s.close();
      toast(t('deleted'));
      onSaved && onSaved(null);
    });
  }
  return s;
}

/* --------------------------------------------------------------- stock in */

export function openStockInForm({ record = null, productId = '', onSaved } = {}) {
  const editing = !!record;
  const s = openSheet({
    title: editing ? t('stock_in_edit') : t('stock_in_title'),
    body: html`
      <form class="form" data-submit="save" autocomplete="off">
        <div class="field-row">
          <label class="field">
            <span class="field-label">${t('field_date')}</span>
            <input class="input" type="date" name="date" value="${record?.date || todayISO()}">
          </label>
          <label class="field">
            <span class="field-label">${t('qty_label')} <em>*</em></span>
            <input class="input" name="qty" inputmode="numeric" value="${digits(record?.qty ?? '')}" placeholder="০" data-input="calc" data-autofocus>
          </label>
        </div>
        <label class="field">
          <span class="field-label">${t('f_product_name')} <em>*</em></span>
          <select class="input" name="product" data-change="product" ${editing ? 'disabled' : ''}>
            <option value="">— ${t('err_pick_product')} —</option>
            ${state.products.map((p) => html`<option value="${p.id}" ${(record?.product_id || productId) === p.id ? 'selected' : ''}>${pick(p)}</option>`)}
          </select>
        </label>
        <div class="field-row">
          <label class="field">
            <span class="field-label">${t('f_unit_cost')}</span>
            <input class="input" name="cost" inputmode="decimal" value="${digits(record?.unit_cost ?? '')}" placeholder="০" data-input="calc">
          </label>
          <label class="field">
            <span class="field-label">${t('f_transport')}</span>
            <input class="input" name="transport" inputmode="decimal" value="${digits(record?.transport ?? 0)}" placeholder="০" data-input="calc">
          </label>
        </div>
        <label class="field">
          <span class="field-label">${t('f_supplier')}</span>
          <input class="input" name="supplier" value="${record?.supplier || ''}" placeholder="${t('f_supplier')}">
        </label>
        <div class="calc-line"><span>${t('total_cost')}</span><b data-total>৳০</b></div>
        ${editing ? '' : html`<label class="check"><input type="checkbox" name="update_cost" checked><span>${t('update_cost_label')}</span></label>`}
        ${editing ? html`<button type="button" class="btn danger-ghost" data-act="delete">${icon('trash', 18)}${t('delete_purchase')}</button>` : ''}
      </form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${editing ? t('update') : t('save_stock_in')}</button>`,
  });

  const total = () => {
    const v = parseNum(val(s, 'qty')) * parseNum(val(s, 'cost')) + parseNum(val(s, 'transport'));
    s.el.querySelector('[data-total]').textContent = money(v);
  };
  on(s.scope, 'calc', total);
  on(s.scope, 'product', (el) => {
    const p = state.products.find((x) => x.id === el.value);
    if (p) s.el.querySelector('[name=cost]').value = digits(p.cost_price);
    total();
  });
  total();

  on(s.scope, 'save', async () => {
    const product_id = record?.product_id || val(s, 'product');
    const qty = parseNum(val(s, 'qty'));
    if (!product_id) return toast(t('err_pick_product'), 'err');
    if (!(qty > 0) || !Number.isInteger(qty)) return toast(t('err_qty_positive'), 'err');
    const unit_cost = Math.max(0, parseNum(val(s, 'cost')));
    const rec = {
      ...(record || { id: uid('s'), created_at: Date.now() }),
      date: val(s, 'date') || todayISO(),
      product_id,
      qty,
      unit_cost,
      transport: Math.max(0, parseNum(val(s, 'transport'))),
      supplier: val(s, 'supplier'),
      note: record?.note || '',
    };
    await putStockIn(rec);
    const p = state.products.find((x) => x.id === product_id);
    if (p && !editing && s.el.querySelector('[name=update_cost]').checked && unit_cost > 0 && unit_cost !== p.cost_price) {
      await putProduct({ ...p, cost_price: unit_cost });
    }
    s.close();
    toast(t('stock_in_saved'));
    onSaved && onSaved(rec);
  });

  if (editing) {
    on(s.scope, 'delete', async () => {
      const ok = await confirmDialog({ title: t('delete_purchase'), text: `${fmt(record.qty)} × ${money(record.unit_cost)}`, yes: t('delete') });
      if (!ok) return;
      await deleteStockIn(record.id);
      s.close();
      toast(t('deleted'));
      onSaved && onSaved(null);
    });
  }
  return s;
}

/* ---------------------------------------------------------------- payment */

export function openPaymentForm({ hawker, payment = null, onSaved }) {
  const s = openSheet({
    title: payment ? t('payment_edit') : t('payment_title'),
    body: html`
      <form class="form" data-submit="save" autocomplete="off">
        <label class="field">
          <span class="field-label">${t('f_amount')} <em>*</em></span>
          <input class="input big" name="amount" inputmode="decimal" value="${digits(payment?.amount ?? '')}" placeholder="০" data-autofocus>
        </label>
        <label class="field">
          <span class="field-label">${t('field_date')}</span>
          <input class="input" type="date" name="date" value="${payment?.date || todayISO()}">
        </label>
        <label class="field">
          <span class="field-label">${t('f_note')}</span>
          <input class="input" name="note" value="${payment?.note || ''}" placeholder="${t('f_note')}">
        </label>
        ${payment ? html`<button type="button" class="btn danger-ghost" data-act="delete">${icon('trash', 18)}${t('delete_payment')}</button>` : ''}
      </form>`,
    footer: html`<button type="button" class="btn primary block" data-act="save">${t('save')}</button>`,
  });

  on(s.scope, 'save', async () => {
    const amount = parseNum(val(s, 'amount'));
    if (!(amount > 0)) return toast(t('err_amount'), 'err');
    const rec = {
      ...(payment || { id: uid('pay'), created_at: Date.now() }),
      hawker_id: hawker.id,
      date: val(s, 'date') || todayISO(),
      amount,
      issue_id: payment?.issue_id || null,
      note: val(s, 'note'),
    };
    await putPayment(rec);
    s.close();
    toast(t('payment_saved'));
    onSaved && onSaved(rec);
  });

  if (payment) {
    on(s.scope, 'delete', async () => {
      const ok = await confirmDialog({ title: t('delete_payment'), text: money(payment.amount), yes: t('delete') });
      if (!ok) return;
      await deletePayment(payment.id);
      s.close();
      toast(t('deleted'));
      onSaved && onSaved(null);
    });
  }
  return s;
}

