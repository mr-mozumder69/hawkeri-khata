// Hash based routing: #/home, #/settle/abc, #/issue?hawker=h1 …
// A hash router needs no server rewrite, so the app also works from any static host.

let renderer = null;

export function setRenderer(fn) {
  renderer = fn;
}

export function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/home';
  const [path, qs] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { path: path || '/home', query };
}

export function navigate(path) {
  const target = '#' + path;
  if (location.hash === target) renderer && renderer();
  else location.hash = target;
}

/** Re-render the current route (after data changes). */
export function refresh() {
  renderer && renderer();
}
