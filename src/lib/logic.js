// Boolean minimizer shared by the K-map tool, the FSM equations and practice mode.
// Quine–McCluskey finds every prime implicant, then an exact-cover search picks the
// fewest terms (ties broken by fewest literals).

export const popcount = x => { let c = 0; while (x) { c += x & 1; x >>>= 1; } return c; };
export const MINUS = '−';
export const fmtN = v => (v < 0 || Object.is(v, -0) ? MINUS : '') + String(Math.abs(v));
export const GROUP_COLORS = ['#2f7fd6', '#e0533d', '#1fa36b', '#b04fc4', '#e09a1a', '#0aa3b5', '#d4447e', '#7d8f1e'];

/** A cube {v, m}: m has a 1 for every variable that is "don't care" inside the term. */
export const covers = (p, x) => (x & ~p.m) === p.v;
export const cubeKey = p => p.v + ',' + p.m;

export function minimize(n, ones, dcs = []) {
  if (!ones.length) return { cover: [], ess: new Set(), primes: [] };
  let cur = [...new Set([...ones, ...dcs])].map(v => ({ v, m: 0 }));
  let primes = [];
  while (cur.length) {
    const next = new Map(), used = new Set();
    for (let i = 0; i < cur.length; i++) for (let j = i + 1; j < cur.length; j++) {
      const a = cur[i], b = cur[j];
      if (a.m !== b.m) continue;
      const d = a.v ^ b.v;
      if (d && !(d & (d - 1))) { const c = { v: a.v & ~d, m: a.m | d }; next.set(cubeKey(c), c); used.add(i); used.add(j); }
    }
    cur.forEach((c, i) => { if (!used.has(i)) primes.push(c); });
    cur = [...next.values()];
  }
  const seen = new Set();
  primes = primes.filter(p => { const k = cubeKey(p); if (seen.has(k)) return false; seen.add(k); return true; });
  const P = primes.filter(p => ones.some(x => covers(p, x)));
  const lit = p => n - popcount(p.m);
  let best = null;
  (function search(unc, ch) {
    if (!unc.length) {
      const L = ch.reduce((s, p) => s + lit(p), 0);
      if (!best || ch.length < best.s.length || (ch.length === best.s.length && L < best.L)) best = { s: ch.slice(), L };
      return;
    }
    if (best && ch.length + 1 > best.s.length) return;
    let x = unc[0], cn = P.filter(p => covers(p, x));
    for (const y of unc) { const c = P.filter(p => covers(p, y)); if (c.length < cn.length) { x = y; cn = c; } }
    cn.sort((a, b) => popcount(b.m) - popcount(a.m)).forEach(p => { ch.push(p); search(unc.filter(y => !covers(p, y)), ch); ch.pop(); });
  })(ones.slice(), []);
  const ess = new Set(P.filter(p => ones.some(x => covers(p, x) && P.filter(q => covers(q, x)).length === 1)).map(cubeKey));
  const cover = best.s.slice().sort((a, b) =>
    (ess.has(cubeKey(b)) - ess.has(cubeKey(a))) || (popcount(b.m) - popcount(a.m)) || (a.v - b.v));
  return { cover, ess, primes: P };
}

export const literals = (cover, n) => cover.reduce((s, c) => s + n - popcount(c.m), 0);

/** Literals of a cube as [{name, neg}] in variable order (MSB first). */
export function termLiterals(c, names) {
  const n = names.length, out = [];
  for (let i = 0; i < n; i++) {
    const b = n - 1 - i;
    if ((c.m >> b) & 1) continue;
    out.push({ name: names[i], neg: !((c.v >> b) & 1) });
  }
  return out;
}

const OVL = s => [...s].map(ch => ch + '̅').join('');
/** Plain-text term using combining overlines, e.g. "X̅" or "T̅A̅·TB". */
export function termPlain(c, names) {
  const p = termLiterals(c, names).map(l => (l.neg ? OVL(l.name) : l.name));
  return p.length ? p.join(names.some(s => s.length > 1) ? '·' : '') : '1';
}
export const overline = OVL;
