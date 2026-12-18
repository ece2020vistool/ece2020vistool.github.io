// Pure state transitions for the datapath tool. stage: 0–4 = one stage, 5 = whole cycle,
// -1 = "about to show Fetch" when Play starts from the whole-cycle view.
import { assemble, commit, DEMOS, disasm, execute, isDone, PROGRAMS } from '../lib/riscv.js';

export const initial = () => demo({ view: 'class', mode: 'demo', demo: 'add', preset: 'tour', src: PROGRAMS.tour.code, stage: 0 }, 'add');

export function load(s, src, setupCount) {
  let A;
  try { A = assemble(src); }
  catch (e) { return { ...s, A: null, asmErr: e.message, loadedSrc: src, st: null, hist: [], lastW: null, setup: [], stage: 0 }; }
  let n = { ...s, A, asmErr: '', loadedSrc: src, st: { pc: 0, regs: Array(32).fill(0), mem: new Map(A.mem) }, hist: [], lastW: null, setup: [], stage: 0 };
  for (let i = 0; i < setupCount; i++) {
    const it = A.byAddr.get(n.st.pc);
    n = step({ ...n, setup: [...n.setup, disasm(A, it.word, n.st.pc)] }) || n;
  }
  return { ...n, lastW: null, stage: 0 };
}

export function step(s) {
  const r = commit(s.A, s.st);
  if (!r) return null;
  return { ...s, hist: [...s.hist, { pc: s.st.pc, regs: s.st.regs, mem: s.st.mem, lastW: s.lastW }], st: r.st, lastW: r.lastW };
}

export function back(s) {
  if (s.hist.length <= s.setup.length) return null;
  const h = s.hist[s.hist.length - 1];
  return { ...s, hist: s.hist.slice(0, -1), st: { pc: h.pc, regs: h.regs, mem: h.mem }, lastW: h.lastW };
}

export function demo(s, k) { return load({ ...s, mode: 'demo', demo: k }, DEMOS[k].src, DEMOS[k].k); }
export function program(s, k) {
  const src = k ? PROGRAMS[k].code : s.src;
  return { ...load({ ...s, mode: 'prog', preset: k || s.preset, src }, src, 0), stage: 5 };
}

export const exec = s => (s.A ? execute(s.A, s.st) : null);
export const done = s => isDone(exec(s), s.st);

export const ops = {
  next(s, play) {
    // -1 means "about to show Fetch" (set when Play starts from the whole-cycle view).
    // If playback was paused before that tick, a manual step treats it as Fetch.
    if (s.stage === -1) { if (play) return { ...s, stage: 0 }; s = { ...s, stage: 0 }; }
    const x = exec(s);
    if (!x) return null;
    if (s.stage === 5) return { ...s, stage: 0 };
    if (s.stage < 4) return { ...s, stage: s.stage + 1 };
    if (s.mode === 'demo' || isDone(x, s.st)) return null;
    const n = step(s);
    return n && { ...n, stage: 0 };
  },
  prev(s) {
    if (s.stage < 0) s = { ...s, stage: 0 };
    if (s.stage === 5 && exec(s)) return { ...s, stage: 4 };
    if (s.stage > 0 && s.stage < 5) return { ...s, stage: s.stage - 1 };
    const b = back(s);
    return b ? { ...b, stage: 4 } : null;
  },
  first: s => (s.mode === 'demo' ? demo(s, s.demo) : { ...load(s, s.loadedSrc, 0), stage: 5 }),
  last(s) {
    const x = exec(s);
    if (!x || isDone(x, s.st)) return null;
    const n = step(s);
    return n && { ...n, stage: 5 };
  },
  beforePlay(s) {
    const x = exec(s);
    if (s.stage === 5 && x) return { ...s, stage: -1 };
    if (s.mode === 'demo' && s.stage === 4) return { ...demo(s, s.demo), stage: -1 };
    return null;
  },
};
