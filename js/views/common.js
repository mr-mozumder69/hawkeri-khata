// Small lookups shared by the views.

import { state } from '../db.js';
import { pick } from '../i18n.js';

export const product = (id) => state.products.find((p) => p.id === id) || { id, name: '?', name_en: '', category: 'other' };
export const hawker = (id) => state.hawkers.find((h) => h.id === id) || { id, name: '?', name_en: '' };
export const pname = (id) => pick(product(id));
export const hname = (id) => pick(hawker(id));
