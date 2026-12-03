// Regenerates the PNG app icons from the vector logo.
//
//   npm i -D playwright && npx playwright install chromium
//   node scripts/make-icons.mjs
//
// (Only needed when the logo changes — the generated files are already in icons/.)

import { writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'icons');

// ৳ (taka sign) outline from Hind Siliguri Bold — same path as js/icons.js
const TAKA =
  'M84 681Q159 681 205.5 633.5Q252 586 252 499V462H287V342H252L253 173Q253 142 273.5 126.0Q294 110 326 110Q386 110 418.0 152.5Q450 195 450 258Q450 343 375 343Q353 343 333 339V461Q364 468 396 468Q492 468 541.0 410.5Q590 353 590 258Q590 146 519.0 68.0Q448 -10 326 -10Q237 -10 175.0 38.5Q113 87 113 173V342H34V462H113V473Q113 551 47 551Q19 551 10 550V674Q51 681 84 681Z';

// Glyph box is x 10..590, y -10..681 (centre 300, 335.5).
const svg = ({ rounded, size }) => {
  const s = rounded ? 0.434 : 0.34;
  const tx = 256 - 300 * s;
  const ty = 256 + 335.5 * s;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B6B5C"/><stop offset="1" stop-color="#1BA98D"/></linearGradient></defs>
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="url(#g)"/>
  <circle cx="424" cy="88" r="152" fill="#fff" opacity=".09"/>
  <circle cx="60" cy="470" r="130" fill="#fff" opacity=".06"/>
  <path transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s} -${s})" fill="#fff" d="${TAKA}"/>
</svg>`;
};

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

async function png(name, { rounded, size }) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0;background:transparent">${svg({ rounded, size })}</body>`);
  await page.screenshot({ path: join(OUT, name), omitBackground: true });
  await page.close();
  console.log('wrote', name);
}

await writeFile(join(OUT, 'favicon.svg'), svg({ rounded: true, size: 512 }));
await png('icon-512.png', { rounded: true, size: 512 });
await png('icon-192.png', { rounded: true, size: 192 });
await png('apple-touch-icon.png', { rounded: true, size: 180 });
await png('icon-maskable-512.png', { rounded: false, size: 512 });

await browser.close();
