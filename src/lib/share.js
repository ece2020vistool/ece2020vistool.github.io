// Shareable links: every tool keeps its setup in the hash, e.g. #kmap?n=4&m=0,2,5.
export const ROUTES = ['home', 'kmap', 'numbers', 'fsm', 'datapath', 'practice'];

export function readHash(hash = location.hash) {
  const h = hash.replace(/^#/, '');
  const i = h.indexOf('?');
  const r = i < 0 ? h : h.slice(0, i);
  const q = i < 0 ? '' : h.slice(i + 1);
  return { route: ROUTES.includes(r) ? r : 'home', params: q ? new URLSearchParams(q) : null };
}

/** "#route?a=1&b=2", dropping empty values; commas stay readable. */
export function hashFor(route, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString().replace(/%2C/gi, ',');
  return `#${route}${q ? '?' + q : ''}`;
}

/** Rewrite the current history entry so the address bar is always a shareable link. */
export function writeHash(route, params) {
  const next = hashFor(route, params);
  // The entry remembers that a tool wrote it, so returning to it with Back doesn't re-open it as a link.
  if (location.hash !== next || history.state?.vistool !== next) history.replaceState({ ...history.state, vistool: next }, '', next);
}

/**
 * True when the current history entry holds an address a tool wrote itself (for example after Back).
 * That address describes state the tool already has, so it must not be re-applied.
 */
export const wroteHash = hash => history.state?.vistool === hash;

// URL-safe base64 for program text.
export function b64encode(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64decode(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)));
}
