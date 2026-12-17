// Parser for sum-of-products answers such as "A'B + CD'", "~A B | C !D" or "A̅B + 1".

/**
 * Parse an SOP expression over the given single-letter variable names (MSB first).
 * Returns { terms: [{ v, m, lits, contradiction }], termCount, literalCount } where each
 * term is a cube like the minimizer's. Throws an Error with a student-friendly message.
 */
export function parseSop(text, names) {
  const src = text.trim();
  if (!src) throw new Error('Type an expression, for example A\'B + CD.');
  if (/[()[\]]/.test(src)) throw new Error('Write it as a sum of products, without parentheses.');
  const n = names.length, upper = names.map(s => s.toUpperCase());
  const parts = src.split(/[+|∨]/);
  const terms = [];
  for (const raw of parts) {
    const t = raw.trim();
    if (!t) throw new Error('There is an empty term: check for a stray "+".');
    if (t === '0') continue;
    if (t === '1') { terms.push({ v: 0, m: (1 << n) - 1, lits: 0, contradiction: false }); continue; }
    let v = 0, care = 0, contradiction = false, lits = 0, neg = false, i = 0;
    const chars = [...t];
    while (i < chars.length) {
      const ch = chars[i];
      if (/\s|[*·.&∧⋅]/.test(ch)) { i++; continue; }
      if (ch === '~' || ch === '!' || ch === '¬') { neg = !neg; i++; continue; }
      const k = upper.indexOf(ch.toUpperCase());
      if (k < 0) throw new Error(`"${ch}" isn't one of the variables ${names.join(', ')}.`);
      i++;
      while (i < chars.length && /['’′̅]/.test(chars[i])) { neg = !neg; i++; }
      const bit = 1 << (n - 1 - k), val = neg ? 0 : bit;
      if (care & bit) { if ((v & bit) !== val) contradiction = true; }
      else { care |= bit; v |= val; lits++; }
      neg = false;
    }
    if (neg) throw new Error('A "~" or "!" must come before a variable.');
    if (!care && !contradiction) throw new Error(`"${t}" has no variables.`);
    terms.push({ v, m: ((1 << n) - 1) & ~care, lits, contradiction });
  }
  return { terms, termCount: terms.length, literalCount: terms.reduce((s, t) => s + t.lits, 0) };
}

export const evalSop = (p, x) => p.terms.some(t => !t.contradiction && (x & ~t.m) === t.v);
