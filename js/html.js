// Tiny safe-HTML template helper.
//
//   html`<p>${userText}</p>`        → userText is escaped
//   html`<p>${icon('home')}</p>`    → icon() returns a raw() object, inserted as-is
//
// Values that are arrays are joined, so lists can be built inline.

const RAW = Symbol('raw');

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const raw = (s) => ({ [RAW]: String(s ?? '') });

export const str = (v) => (v && typeof v === 'object' && RAW in v ? v[RAW] : String(v ?? ''));

const part = (v) => {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  if (typeof v === 'object' && RAW in v) return v[RAW];
  return esc(v);
};

export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
  return raw(out);
}
