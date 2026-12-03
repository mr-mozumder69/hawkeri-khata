// Language / theme preferences. Kept separate from app.js so views can import it
// without creating an import cycle.

import { saveSettings, state } from './db.js';
import { setLang, t } from './i18n.js';
import { applyTheme } from './ui.js';
import { refresh } from './router.js';

let navRenderer = null;
export function setNavRenderer(fn) {
  navRenderer = fn;
}

export async function setLanguage(lang) {
  if (lang !== 'bn' && lang !== 'en') return;
  setLang(lang);
  document.title = t('app_name');
  await saveSettings({ lang });
  navRenderer && navRenderer();
  refresh();
}

export async function setTheme(theme) {
  if (!['light', 'dark', 'system'].includes(theme)) return;
  await saveSettings({ theme });
  applyTheme(theme);
}

export { state };
