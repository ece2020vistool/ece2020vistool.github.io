// Finite state machine definitions. The traffic light follows Harris & Harris, Ch. 3, and keeps its
// state-bit names (S, S′) as the lecture slides do; the others use the lectures' Q and Q⁺.
import { minimize } from './logic.js';

export const lightColor = (a, b) => ['green', 'yellow', 'red', '?'][a * 2 + b];

export const MACHINES = {
  moore101: {
    name: '101 detector (Moore)', type: 'Moore', ins: ['X'], outs: ['Z'], seq: '1 0 1 0 1 1 0 1',
    st: [
      { n: 'S0', o: [0], d: 'nothing matched yet', x: 110, y: 100 },
      { n: 'S1', o: [0], d: 'last input was 1', x: 350, y: 100 },
      { n: 'S2', o: [0], d: 'last inputs were 1, 0', x: 350, y: 300 },
      { n: 'S3', o: [1], d: 'just saw 1, 0, 1', x: 110, y: 300 },
    ],
    nx: (s, i) => [[0, 1], [2, 1], [0, 3], [2, 1]][s][i[0]],
    about: 'Moore machine: Z is 1 for one cycle after the input X has been 1, 0, 1 on three consecutive rising clock edges. Overlapping patterns count. The output depends only on the state.',
  },
  mealy101: {
    name: '101 detector (Mealy)', type: 'Mealy', ins: ['X'], outs: ['Z'], seq: '1 0 1 0 1 1 0 1',
    st: [
      { n: 'S0', d: 'nothing matched yet', x: 150, y: 200 },
      { n: 'S1', d: 'last input was 1', x: 360, y: 125 },
      { n: 'S2', d: 'last inputs were 1, 0', x: 360, y: 320 },
    ],
    nx: (s, i) => [[0, 1], [2, 1], [0, 1]][s][i[0]],
    mo: (s, i) => [s === 2 && i[0] === 1 ? 1 : 0],
    about: 'Mealy machine for the same pattern: Z depends on the state and the current input, so it needs one fewer state and rises during the cycle the final 1 arrives, a cycle earlier than the Moore version.',
  },
  traffic: {
    name: 'Traffic light (Moore)', type: 'Moore', sv: 'S', ins: ['TA', 'TB'], outs: ['LA1', 'LA0', 'LB1', 'LB0'], seq: '10 10 00 01 01 00 10 10',
    st: [
      { n: 'S0', o: [0, 0, 1, 0], d: 'A green, B red', x: 110, y: 100 },
      { n: 'S1', o: [0, 1, 1, 0], d: 'A yellow, B red', x: 350, y: 100 },
      { n: 'S2', o: [1, 0, 0, 0], d: 'A red, B green', x: 350, y: 300 },
      { n: 'S3', o: [1, 0, 0, 1], d: 'A red, B yellow', x: 110, y: 300 },
    ],
    nx: (s, i) => [i[0] ? 0 : 1, 2, i[1] ? 2 : 3, 0][s],
    short: o => `A:${lightColor(o[0], o[1])[0].toUpperCase()} B:${lightColor(o[2], o[3])[0].toUpperCase()}`,
    tsig: [{ n: 'LA', f: o => lightColor(o[0], o[1]) }, { n: 'LB', f: o => lightColor(o[2], o[3]) }],
    about: 'Street A stays green while sensor TA sees traffic, turns yellow for one cycle, then street B gets green while TB sees traffic. Lights are encoded green = 00, yellow = 01, red = 10 on LA1:0 and LB1:0.',
  },
  div3: {
    name: 'Divide-by-3 counter', type: 'Moore', ins: [], outs: ['Y'], seq: '',
    st: [
      { n: 'S0', o: [1], d: 'output high', x: 230, y: 95 },
      { n: 'S1', o: [0], d: 'output low', x: 370, y: 300 },
      { n: 'S2', o: [0], d: 'output low', x: 90, y: 300 },
    ],
    nx: s => (s + 1) % 3,
    about: 'No inputs at all: the state moves on every rising clock edge, and Y is 1 in one cycle out of three, so Y runs at a third of the clock frequency.',
  },
};

/** State-variable letter and the mark for its next value. */
export const stateVar = F => F.sv ?? 'Q';
export const nextMark = F => (stateVar(F) === 'Q' ? '⁺' : '′');
export const stateBits = F => Math.max(1, Math.ceil(Math.log2(F.st.length)));
export const output = (F, s, i) => (F.type === 'Mealy' ? F.mo(s, i) : F.st[s].o);
export const toBits = (v, n) => [...Array(n)].map((_, j) => (v >> (n - 1 - j)) & 1);

/** Parse "1 0 1" or "10 01" into per-clock input vectors; throws a readable error. */
export function parseSeq(F, text) {
  const t = text.trim();
  if (!t || !F.ins.length) return [];
  const ni = F.ins.length;
  return t.split(/[\s,]+/).map(tok => {
    if (!new RegExp(`^[01]{${ni}}$`).test(tok)) throw new Error(`"${tok}" should be ${ni} bit${ni > 1 ? 's' : ''} (${F.ins.join(', ')}) per clock.`);
    return [...tok].map(Number);
  });
}

/** Transition rows per state with input conditions merged by the minimizer. */
export function transitionRows(F) {
  const ni = F.ins.length, rows = [];
  F.st.forEach((_, s) => {
    const g = new Map();
    for (let c = 0; c < 1 << ni; c++) {
      const i = toBits(c, ni), t = F.nx(s, i), o = F.type === 'Mealy' ? F.mo(s, i).join('') : '';
      const k = t + '|' + o;
      if (!g.has(k)) g.set(k, { t, o, c: [] });
      g.get(k).c.push(c);
    }
    g.forEach(({ t, o, c }) => {
      const cubes = c.length === 1 << ni ? [{ v: 0, m: (1 << ni) - 1 }] : minimize(ni, c, []).cover;
      cubes.forEach(cube => rows.push({ s, t, o, cube }));
    });
  });
  return rows;
}

/** Minimized next-state and output equations; unused state codes are don't cares. */
export function equations(F) {
  const k = stateBits(F), ni = F.ins.length, n = k + ni, N = F.st.length, mealy = F.type === 'Mealy';
  const q = stateVar(F), stateVars = k === 1 ? [q + '0'] : [q + '1', q + '0'];
  const vars = [...stateVars, ...F.ins];
  const next = [];
  for (let j = 0; j < k; j++) {
    const on = [], dc = [];
    for (let m = 0; m < 1 << n; m++) {
      const code = m >> ni, i = toBits(m & ((1 << ni) - 1), ni);
      if (code >= N) { dc.push(m); continue; }
      if ((F.nx(code, i) >> (k - 1 - j)) & 1) on.push(m);
    }
    next.push({ bit: k - 1 - j, vars, cover: minimize(n, on, dc).cover });
  }
  const outs = F.outs.map((name, j) => {
    const nv = mealy ? n : k, on = [], dc = [];
    for (let m = 0; m < 1 << nv; m++) {
      const code = mealy ? m >> ni : m, i = mealy ? toBits(m & ((1 << ni) - 1), ni) : [];
      if (code >= N) { dc.push(m); continue; }
      if (output(F, code, i)[j]) on.push(m);
    }
    return { name, vars: mealy ? vars : stateVars, cover: minimize(nv, on, dc).cover };
  });
  return { next, outs, vars, unused: (1 << k) > N };
}

/** Run a machine from reset over input vectors; returns per-edge states and outputs. */
export function simulate(F, inputs) {
  let s = 0;
  const states = [], outs = [];
  for (const i of inputs) { outs.push(output(F, s, i)); s = F.nx(s, i); states.push(s); }
  return { states, outs };
}
