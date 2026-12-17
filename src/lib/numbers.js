// Number-system helpers: interpreting bit patterns and a bit-accurate ripple-carry adder.

/** Two's complement value of a w-bit pattern. */
export const signed = (x, w) => (x >= 2 ** (w - 1) ? x - 2 ** w : x);
export const bitString = (x, w) => x.toString(2).padStart(w, '0');

/** Unsigned, two's complement and sign/magnitude readings, divided by 2^f fraction bits. */
export function readings(x, w, f = 0) {
  const sc = 2 ** f, mag = x & (2 ** (w - 1) - 1);
  return { u: x / sc, t: signed(x, w) / sc, sm: ((x >> (w - 1)) & 1 ? -mag : mag) / sc };
}

/**
 * Ripple-carry addition of two w-bit patterns. For subtraction B is inverted and the
 * carry into column 0 is 1, exactly like the hardware.
 */
export function rippleAdd(a, b, w, sub = false) {
  const mask = 2 ** w - 1, bb = sub ? (~b) & mask : b, cin = sub ? 1 : 0;
  let c = cin;
  const cols = [];
  for (let i = 0; i < w; i++) {
    const ai = (a >> i) & 1, bi = (bb >> i) & 1, s = ai ^ bi ^ c, co = (ai & bi) | (ai & c) | (bi & c);
    cols.push({ ai, bi, ci: c, s, co });
    c = co;
  }
  const sum = cols.reduce((t, q, i) => t | (q.s << i), 0);
  // Signed overflow: carry into the top column differs from the carry out.
  return { b: bb, cin, cols, sum, cout: c, overflow: cols[w - 1].ci ^ c };
}

/** Width change keeping the value: sign-extend two's complement, re-pack sign/magnitude. */
export function resize(x, oldW, w, mode) {
  if (mode === 'sm') {
    const neg = (x >> (oldW - 1)) & 1, mag = x & (2 ** (oldW - 1) - 1) & (2 ** (w - 1) - 1);
    return (neg ? 2 ** (w - 1) : 0) | mag;
  }
  if (w > oldW && mode === 'two' && (x >> (oldW - 1)) & 1) x |= (2 ** w - 1) & ~(2 ** oldW - 1);
  return x & (2 ** w - 1);
}
