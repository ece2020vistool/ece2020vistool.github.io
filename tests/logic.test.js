import { describe, expect, it } from 'vitest';
import { minimize, covers, popcount, literals } from '../src/lib/logic.js';
import { parseSop, evalSop } from '../src/practice/expr.js';

// Brute force: the fewest terms (then literals) over all subsets of prime implicants.
function bruteMin(n, ones, dcs) {
  const all = [];
  for (let m = 0; m < 1 << n; m++) for (let v = 0; v < 1 << n; v++) {
    if (v & m) continue;
    const cube = { v, m }, cells = [...Array(1 << n).keys()].filter(x => covers(cube, x));
    if (cells.every(x => ones.includes(x) || dcs.includes(x))) all.push(cube);
  }
  let best = null;
  const k = all.length;
  // Only search small covers (enough for 3 variables).
  const rec = (i, chosen) => {
    if (best && chosen.length > best.t) return;
    if (ones.every(x => chosen.some(c => covers(c, x)))) {
      const L = chosen.reduce((s, c) => s + n - popcount(c.m), 0);
      if (!best || chosen.length < best.t || (chosen.length === best.t && L < best.L)) best = { t: chosen.length, L };
      return;
    }
    if (i >= k) return;
    rec(i + 1, [...chosen, all[i]]);
    rec(i + 1, chosen);
  };
  rec(0, []);
  return best;
}

describe('minimizer', () => {
  it('matches brute force on all 256 three-variable functions', () => {
    for (let f = 0; f < 256; f++) {
      const ones = [...Array(8).keys()].filter(m => (f >> m) & 1);
      const { cover } = minimize(3, ones, []);
      for (let m = 0; m < 8; m++) expect(cover.some(c => covers(c, m))).toBe(ones.includes(m));
      if (!ones.length) { expect(cover).toEqual([]); continue; }
      const b = bruteMin(3, ones, []);
      expect([cover.length, literals(cover, 3)]).toEqual([b.t, b.L]);
    }
  });

  it('uses don\'t cares and never covers a 0 on random four-variable maps', () => {
    let seed = 7;
    const r = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let t = 0; t < 300; t++) {
      const ones = [], dcs = [];
      for (let m = 0; m < 16; m++) { const x = r(); if (x < 0.4) ones.push(m); else if (x < 0.5) dcs.push(m); }
      const { cover } = minimize(4, ones, dcs);
      for (let m = 0; m < 16; m++) {
        const c = cover.some(p => covers(p, m));
        if (ones.includes(m)) expect(c).toBe(true);
        else if (!dcs.includes(m)) expect(c).toBe(false);
      }
    }
  });

  it('gives the default map B\'D\' + BD', () => {
    const { cover } = minimize(4, [0, 2, 5, 7, 8, 10, 13, 15], []);
    expect(cover.map(c => [c.v, c.m])).toEqual(expect.arrayContaining([[0, 0b1010], [0b0101, 0b1010]]));
    expect(cover).toHaveLength(2);
  });
});

describe('SOP answer parser', () => {
  const N = ['A', 'B', 'C', 'D'];
  it('accepts several notations', () => {
    for (const s of ["B'D' + BD", '~B~D | B D', '!B&!D + B*D', 'B̅D̅ + BD', "b'd'+bd"]) {
      const p = parseSop(s, N);
      expect(p.termCount).toBe(2);
      expect(p.literalCount).toBe(4);
      for (let m = 0; m < 16; m++) expect(evalSop(p, m)).toBe([0, 2, 5, 7, 8, 10, 13, 15].includes(m));
    }
  });
  it('handles constants and contradictions', () => {
    expect(evalSop(parseSop('1', N), 9)).toBe(true);
    expect(evalSop(parseSop("AA'", N), 9)).toBe(false);
  });
  it('rejects bad input with a readable message', () => {
    expect(() => parseSop('A(B+C)', N)).toThrow(/parentheses/);
    expect(() => parseSop('A + E', N)).toThrow(/isn't one of the variables/);
    expect(() => parseSop('A + ', N)).toThrow(/empty term/);
    expect(() => parseSop('', N)).toThrow(/Type an expression/);
  });
});
