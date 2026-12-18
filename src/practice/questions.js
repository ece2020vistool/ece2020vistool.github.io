// Practice questions. Every question is generated from a seed, so a link can reproduce it,
// and checked with the same code the visualizers use.
import { minimize, literals, termLiterals, fmtN } from '../lib/logic.js';
import { bitString, readings, rippleAdd, signed } from '../lib/numbers.js';
import { MACHINES, output, transitionRows } from '../lib/fsm.js';
import { assemble, bin, CLASS_KEYS, CLASS_TEXT, classSignals, decode, FIELDS, hex8 } from '../lib/riscv.js';
import { parseSop, evalSop } from './expr.js';
import { b64encode } from '../lib/share.js';

export const TOPICS = [['mix', 'Mixed'], ['kmap', 'K-maps'], ['num', 'Number systems'], ['fsm', 'FSMs'], ['dp', 'Datapath']];

/** Small seeded PRNG (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export const newSeed = () => 1 + Math.floor(Math.random() * 2 ** 31);

const ok = (msg, fields = {}) => ({ ok: true, msg, fields });
const no = (msg, fields = {}) => ({ ok: false, msg, fields });

/* ---------------- K-maps ---------------- */
const termApos = (c, names) => { const l = termLiterals(c, names); return l.length ? l.map(x => x.name + (x.neg ? "'" : '')).join('') : '1'; };
export const sopText = (cover, names) => (cover.length ? cover.map(c => termApos(c, names)).join(' + ') : '0');

function essText(res) {
  const e = res.cover.filter(c => res.ess.has(c.v + ',' + c.m)).length;
  return e === 0 ? 'None is essential: every 1 can be covered in more than one way, so there is more than one minimal answer.'
    : e === res.cover.length ? `All ${e === 1 ? 'of it is' : `${e} are`} essential.` : `${e} of them ${e === 1 ? 'is' : 'are'} essential.`;
}

function kmapQuestion(r, seed) {
  let n, ones, dcs, res;
  for (let tries = 0; tries < 40; tries++) {
    n = r() < 0.4 ? 3 : 4;
    ones = []; dcs = [];
    const useDc = r() < 0.5;
    for (let m = 0; m < 1 << n; m++) { const x = r(); if (x < 0.45) ones.push(m); else if (useDc && x < 0.55) dcs.push(m); }
    if (ones.length < 3 || ones.length + dcs.length === 1 << n) continue;
    res = minimize(n, ones, dcs);
    // Worth practising: at least two groups, and at least one group bigger than a single cell.
    if (res.cover.length >= 2 && res.cover.some(c => c.m)) break;
  }
  const names = ['A', 'B', 'C', 'D'].slice(0, n), lits = literals(res.cover, n), G = res.cover.length;
  return {
    topic: 'kmap', kind: 'sop', seed,
    title: 'Minimal sum of products',
    prompt: [
      { p: `Find a minimal sum-of-products expression for this ${n}-variable function.` },
      { code: `F(${names.join(', ')}) = Σm(${ones.join(', ')})${dcs.length ? ` + d(${dcs.join(', ')})` : ''}` },
      { p: `Write complements with an apostrophe (A' means NOT A) and OR with +, for example A'B + CD'. ${names[0]} is the most significant variable.` },
    ],
    fields: [{ id: 'f', label: 'F =', type: 'text', placeholder: n === 3 ? "A'B + C" : "A'B + CD'", width: 280 }],
    check(a) {
      let p;
      try { p = parseSop(a.f || '', names); } catch (e) { return no(e.message, { f: false }); }
      for (let m = 0; m < 1 << n; m++) {
        if (dcs.includes(m)) continue;
        const want = ones.includes(m), got = evalSop(p, m);
        if (want !== got) {
          const vals = names.map((v, i) => `${v}=${(m >> (n - 1 - i)) & 1}`).join(', ');
          return no(`Not the same function: for m${m} (${vals}) your expression gives ${+got}, but F = ${+want}.`, { f: false });
        }
      }
      if (p.termCount > G || (p.termCount === G && p.literalCount > lits))
        return no(`That is the right function, but it isn't minimal: you used ${p.termCount} term${p.termCount === 1 ? '' : 's'} and ${p.literalCount} literals. The minimum is ${G} term${G === 1 ? '' : 's'} and ${lits} literals.`, { f: false });
      return ok(`Correct and minimal: ${G} term${G === 1 ? '' : 's'}, ${lits} literals.`, { f: true });
    },
    solution: [
      { code: `F = ${sopText(res.cover, names)}` },
      { p: `${G} prime implicant${G === 1 ? '' : 's'}, ${lits} literals. ${essText(res)} Other answers with the same number of terms and literals are also accepted.` },
    ],
    link: { route: 'kmap', params: { n, m: ones.join(','), d: dcs.join(',') }, text: 'See the groups in the K-Map tool' },
  };
}

/* ---------------- Number systems ---------------- */
function parseBits(s, w) {
  const t = String(s || '').replace(/[\s_]/g, '').replace(/^0b/i, '');
  if (!/^[01]+$/.test(t)) throw new Error(`Write ${w} binary digits, for example ${'1'.padEnd(w, '0')}.`);
  if (t.length !== w) throw new Error(`Give all ${w} bits (you wrote ${t.length}).`);
  return parseInt(t, 2);
}
const parseDec = s => { const t = String(s || '').trim().replace(/−/g, '-'); const v = Number(t); if (t === '' || !Number.isFinite(v)) throw new Error('Type a decimal number.'); return v; };
const READ_NAME = { u: 'an unsigned number', two: "a two's complement number", sm: 'a sign/magnitude number' };

function numQuestion(r, seed) {
  const kind = pick(r, ['toTwos', 'read', 'add']), w = 8;
  if (kind === 'toTwos') {
    const v = r() < 0.8 ? -int(r, 1, 128) : int(r, 1, 127), x = v < 0 ? v + 256 : v;
    const mag = Math.abs(v), steps = v < 0 && mag !== 128
      ? [{ p: `Start from +${mag} = ${bitString(mag, w)}.` }, { p: `Invert every bit: ${bitString((~mag) & 255, w)}.` }, { p: `Add 1: ${bitString(x, w)}.` }]
      : v === -128 ? [{ p: '−128 is the most negative 8-bit value: just the sign bit, with weight −128.' }] : [{ p: 'Positive numbers look the same as unsigned, with a 0 sign bit.' }];
    return {
      topic: 'num', kind, seed, title: "Decimal to two's complement",
      prompt: [{ p: `Write ${fmtN(v)} as an ${w}-bit two's complement number.` }],
      fields: [{ id: 'b', label: 'Bits', type: 'text', placeholder: '8 bits', width: 160 }],
      check(a) {
        let got; try { got = parseBits(a.b, w); } catch (e) { return no(e.message, { b: false }); }
        if (got === x) return ok(`Correct: ${bitString(x, w)} = ${fmtN(v)}.`, { b: true });
        const asSigned = signed(got, w);
        return no(`${bitString(got, w)} is ${fmtN(asSigned)} in two's complement, not ${fmtN(v)}.${v < 0 && got === ((~mag) & 255) ? ' You inverted the bits but forgot to add 1.' : ''}`, { b: false });
      },
      solution: [{ code: `${fmtN(v)} = ${bitString(x, w)}` }, ...steps],
      link: { route: 'numbers', params: { v: 'rep', w, x: x.toString(16).toUpperCase(), as: 'two' }, text: 'Explore the bits in the Number Systems tool' },
    };
  }
  if (kind === 'read') {
    const as = pick(r, ['u', 'two', 'two', 'sm']), x = r() < 0.7 ? int(r, 128, 255) : int(r, 1, 127), V = readings(x, w);
    const val = as === 'u' ? V.u : as === 'two' ? V.t : V.sm;
    const terms = [];
    for (let i = w - 1; i >= 0; i--) if ((x >> i) & 1) {
      if (as === 'sm' && i === w - 1) continue;
      terms.push(as === 'two' && i === w - 1 ? -(2 ** i) : 2 ** i);
    }
    const expl = as === 'sm' ? `Sign bit ${x >> 7} means ${x >> 7 ? 'negative' : 'positive'}; magnitude = ${terms.join(' + ') || 0} = ${Math.abs(val)}.`
      : `${terms.map(fmtN).join(' + ').replace(/\+ −/g, '− ')} = ${fmtN(val)}`;
    return {
      topic: 'num', kind, seed, title: 'Reading a bit pattern',
      prompt: [{ p: `What decimal value does this 8-bit pattern have when read as ${READ_NAME[as]}?` }, { code: bitString(x, w) }],
      fields: [{ id: 'd', label: 'Value', type: 'text', placeholder: 'decimal', width: 140 }],
      check(a) {
        let got; try { got = parseDec(a.d); } catch (e) { return no(e.message, { d: false }); }
        if (got === val) return ok(`Correct: ${fmtN(val)}.`, { d: true });
        const other = Object.entries({ u: V.u, two: V.t, sm: V.sm }).find(([k, v]) => k !== as && v === got);
        return no(`Not quite.${other ? ` ${fmtN(got)} is what you get reading it as ${READ_NAME[other[0]]}.` : ''}`, { d: false });
      },
      solution: [{ code: `${bitString(x, w)} = ${fmtN(val)}` }, { p: expl }],
      link: { route: 'numbers', params: { v: 'rep', w, x: x.toString(16).toUpperCase(), as }, text: 'See the place values in the Number Systems tool' },
    };
  }
  // Addition or subtraction with overflow detection.
  const sub = r() < 0.3, ta = int(r, -128, 127), tb = int(r, -128, 127);
  const a = ta < 0 ? ta + 256 : ta, b = tb < 0 ? tb + 256 : tb, res = rippleAdd(a, b, w, sub);
  const trueS = sub ? ta - tb : ta + tb, op = sub ? '−' : '+';
  return {
    topic: 'num', kind, seed, title: sub ? "Two's complement subtraction" : "Two's complement addition",
    prompt: [{ p: `Compute A ${op} B with an 8-bit adder${sub ? ' (subtract by inverting B and carrying in 1)' : ''}. Then say whether signed (two's complement) overflow happens.` },
      { code: `A = ${bitString(a, w)}   (${fmtN(ta)})\nB = ${bitString(b, w)}   (${fmtN(tb)})` }],
    fields: [{ id: 's', label: 'Sum bits', type: 'text', placeholder: '8 bits', width: 160 },
      { id: 'v', label: 'Signed overflow?', type: 'select', options: [['', 'choose'], ['1', 'Yes'], ['0', 'No']] }],
    check(ans) {
      const f = {};
      let sumOk = false, msg = '';
      try { const got = parseBits(ans.s, w); sumOk = got === res.sum; if (!sumOk) msg = `The sum bits aren't right. `; } catch (e) { msg = e.message + ' '; }
      f.s = sumOk;
      const vOk = ans.v === String(res.overflow);
      f.v = vOk;
      if (ans.v === '' || ans.v === undefined) { f.v = false; msg += 'Choose whether overflow happens.'; }
      else if (!vOk) msg += res.overflow ? `Overflow does happen: ${fmtN(trueS)} doesn't fit in −128 … 127.` : `No overflow: ${fmtN(trueS)} fits in −128 … 127.`;
      return sumOk && vOk ? ok(`Correct: ${bitString(res.sum, w)} = ${fmtN(signed(res.sum, w))}, ${res.overflow ? 'with' : 'no'} overflow.`, f) : no(msg.trim(), f);
    },
    solution: [
      { code: `${bitString(a, w)}\n${op} ${bitString(b, w)}\n= ${bitString(res.sum, w)}   (carry out ${res.cout})` },
      { p: `As two's complement: ${fmtN(ta)} ${op} ${fmtN(tb)} = ${fmtN(trueS)}; the 8-bit result reads ${fmtN(signed(res.sum, w))}.` },
      { p: `Carry into the top column is ${res.cols[w - 1].ci} and carry out is ${res.cout}. ${res.overflow ? 'They differ, so the signed result overflowed.' : 'They match, so there is no signed overflow.'}` },
    ],
    link: { route: 'numbers', params: { v: 'add', w, a: ta, b: tb, op: sub ? 'sub' : 'add' }, text: 'Watch the carries ripple in the Number Systems tool' },
  };
}

/* ---------------- FSMs ---------------- */
function fsmQuestion(r, seed) {
  const key = pick(r, ['moore101', 'moore101', 'mealy101', 'traffic']), F = MACHINES[key], ni = F.ins.length;
  const len = key === 'traffic' ? 5 : 6;
  const inputs = [...Array(len)].map(() => F.ins.map(() => (r() < 0.55 ? 1 : 0)));
  const kind = key !== 'traffic' && r() < 0.5 ? 'outputs' : 'states';
  const states = [], outs = [];
  let s = 0;
  inputs.forEach(i => { const before = s; s = F.nx(s, i); states.push(s); outs.push(F.type === 'Mealy' ? F.mo(before, i)[0] : F.st[s].o[0]); });
  const before = [0, ...states.slice(0, -1)];
  const seqText = inputs.map(i => i.join('')).join(' ');
  const rows = transitionRows(F).map(row => [F.st[row.s].n, ...F.ins.map((_, j) => { const b = ni - 1 - j; return (row.cube.m >> b) & 1 ? 'X' : String((row.cube.v >> b) & 1); }),
    F.st[row.t].n, ...(F.type === 'Mealy' ? [...row.o] : [])]);
  const prompt = [
    { p: `${F.name}: ${F.about}` },
    { table: { head: ['Current', ...F.ins, 'Next', ...(F.type === 'Mealy' ? F.outs : [])], rows } },
  ];
  if (F.type === 'Moore' && key !== 'traffic') prompt.push({ table: { head: ['State', ...F.outs], rows: F.st.map(st => [st.n, ...st.o.map(String)]) } });
  prompt.push({ p: `It starts in S0 after reset. These ${ni > 1 ? `input pairs (${F.ins.join(' ')})` : 'inputs'} are applied in ${len} clock cycles, each sampled on that cycle's rising edge:` }, { code: seqText });
  if (kind === 'states') prompt.push({ p: `List the state after each of the ${len} rising edges, separated by spaces (for example S1 S2 …).` });
  else if (F.type === 'Moore') prompt.push({ p: `List Z in the cycle after each of the ${len} edges (Z comes from the new state), separated by spaces.` });
  else prompt.push({ p: `List Z during each of the ${len} cycles, while that cycle's input is applied (Mealy: Z depends on the state and the input), separated by spaces.` });
  const want = kind === 'states' ? states.map(x => F.st[x].n) : outs.map(String);
  return {
    topic: 'fsm', kind, seed, title: kind === 'states' ? 'Trace the states' : 'Trace the output',
    prompt,
    fields: [{ id: 't', label: kind === 'states' ? 'States' : 'Z', type: 'text', placeholder: kind === 'states' ? 'S1 S2 …' : '0 1 …', width: 300 }],
    check(a) {
      const toks = String(a.t || '').trim().split(/[\s,→>-]+/).filter(Boolean).map(t => (kind === 'states' ? 'S' + t.replace(/^s/i, '') : t));
      if (toks.length !== len) return no(`Give exactly ${len} values (you gave ${toks.length}).`, { t: false });
      const bad = toks.findIndex((t, i) => t.toUpperCase() !== want[i].toUpperCase());
      if (bad < 0) return ok('Correct trace.', { t: true });
      const inp = F.ins.map((n, j) => `${n} = ${inputs[bad][j]}`).join(', ');
      return no(kind === 'states'
        ? `Edge ${bad + 1} is the first mistake: from ${F.st[before[bad]].n} with ${inp}, the machine goes to ${want[bad]}.`
        : `Cycle ${bad + 1} is the first mistake: ${F.type === 'Mealy' ? `in ${F.st[before[bad]].n} with ${inp}` : `in ${F.st[states[bad]].n}`}, Z = ${want[bad]}.`, { t: false });
    },
    solution: [
      { code: inputs.map((i, k) => `edge ${k + 1}: ${F.st[before[k]].n} --${i.join('')}--> ${F.st[states[k]].n}${key !== 'traffic' ? `   Z = ${outs[k]}` : ''}`).join('\n') },
      { p: `Answer: ${want.join(' ')}` },
    ],
    link: { route: 'fsm', params: { m: key, seq: seqText }, text: 'Clock it through in the FSM tool' },
  };
}

/* ---------------- Datapath ---------------- */
function randomInstr(r, types) {
  const t = pick(r, types), x = () => 'x' + int(r, 1, 31);
  switch (t) {
    case 'R': return `${pick(r, ['add', 'sub', 'and', 'or', 'slt'])} ${x()}, ${x()}, ${x()}`;
    case 'I': return `${pick(r, ['addi', 'andi', 'ori', 'slti'])} ${x()}, ${x()}, ${int(r, -100, 100)}`;
    case 'L': return `lw ${x()}, ${4 * int(r, -8, 16)}(${x()})`;
    case 'S': return `sw ${x()}, ${4 * int(r, -8, 16)}(${x()})`;
    case 'B': { let o = 0; while (!o) o = 4 * int(r, -8, 8); return `beq ${x()}, ${x()}, ${o}`; }
    case 'J': { let o = 0; while (!o) o = 4 * int(r, -16, 16); return `jal ${pick(r, ['x1', 'x0', x()])}, ${o}`; }
  }
  return null;
}
const wordOf = text => assemble(text).prog[0].word;
function fieldBreakdown(w) {
  const d = decode(w), bits = bin(w, 32);
  return FIELDS[d.fmt].map(([nm, hi, lo]) => `${nm} = ${bits.slice(31 - hi, 32 - lo)}`).join('  ');
}
const CHOICES = { alu_ctrl: ['add', 'sub', 'and', 'or', 'slt'], pc_src: ['0', '1', '2'] };
const OPTS = k => [['', '–'], ...(CHOICES[k] ?? ['0', '1']).map(v => [v, v]), ['x', 'X']];

function dpQuestion(r, seed) {
  const kind = pick(r, ['control', 'control', 'encode', 'decode']);
  if (kind === 'control') {
    // jal is left out: the lecture drawing has no path that writes PC + 4 to rd.
    const text = randomInstr(r, ['R', 'I', 'L', 'S', 'B']), d = decode(wordOf(text)), br = d.t === 'B';
    const taken = br && (r() < 0.5 || d.rs1 === d.rs2), c = classSignals(d, taken);
    // With data memory disabled, R/W doesn't matter (lecture writes 0).
    const free = k => c[k] == null || (k === 'mem_rw' && !c.mem_en);
    // Registers start at 0, so a branch that should not be taken needs rs1 and rs2 made different first.
    const code = br && !taken ? `addi x${d.rs1 || d.rs2}, x0, 1\n${text}` : text;
    return {
      topic: 'dp', kind, seed, title: 'Control signals',
      prompt: [{ p: `Fill in the control signals for this instruction on the lecture datapath. Use X for a don’t care.${br ? ` The branch is ${taken ? '' : 'not '}taken, and the ALU compares by subtracting.` : ''}` }, { code: text }],
      fields: CLASS_KEYS.map(k => ({ id: k, label: k, type: 'select', options: OPTS(k) })),
      check(a) {
        const f = {}, wrong = [];
        CLASS_KEYS.forEach(k => {
          const got = a[k] || '';
          f[k] = free(k) ? got !== '' : got === String(c[k]);
          if (!f[k]) wrong.push(k);
        });
        if (!wrong.length) return ok(`Correct: every signal is right for ${d.mn}.`, f);
        return no(`Check ${wrong.join(', ')}.`, f);
      },
      solution: [{ table: { head: ['Signal', 'Value', 'Meaning'], rows: CLASS_KEYS.map(k => [k, c[k] == null ? 'X' : String(c[k]), k === 'mem_rw' && !c.mem_en ? 'doesn’t matter, memory is off' : CLASS_TEXT[k](c[k])]) } }],
      link: { route: 'datapath', params: { code: b64encode(code) }, text: 'Watch it in the Datapath tool' },
    };
  }
  if (kind === 'encode') {
    const text = randomInstr(r, ['R', 'R', 'I', 'L', 'S']), w = wordOf(text);
    return {
      topic: 'dp', kind, seed, title: 'Encode an instruction',
      prompt: [{ p: 'What is the 32-bit machine code for this instruction? Give it in hexadecimal.' }, { code: text }],
      fields: [{ id: 'h', label: 'Machine code', type: 'text', placeholder: '0x00000000', width: 180 }],
      check(a) {
        const t = String(a.h || '').trim().replace(/^0x/i, '').replace(/[\s_]/g, '');
        if (!/^[0-9a-f]{1,8}$/i.test(t)) return no('Write up to 8 hex digits, for example 0x00628E33.', { h: false });
        const got = parseInt(t, 16);
        if (got === (w >>> 0)) return ok(`Correct: ${hex8(w)}.`, { h: true });
        const opOk = (got & 127) === (w & 127);
        return no(opOk ? `The opcode is right, but another field is off. Your word decodes to ${fieldBreakdown(got | 0)}.` : `The opcode (bits 6:0) should be ${bin(w & 127, 7)}.`, { h: false });
      },
      solution: [{ code: hex8(w) }, { p: fieldBreakdown(w) }],
      link: { route: 'datapath', params: { code: b64encode(text) }, text: 'See the fields in the Datapath tool' },
    };
  }
  const text = randomInstr(r, ['R', 'I', 'L', 'S', 'B', 'J']), w = wordOf(text);
  return {
    topic: 'dp', kind, seed, title: 'Decode machine code',
    prompt: [{ p: 'Which instruction is this? Write it in assembly with x-register names, for example add x5, x6, x7. Branch and jump offsets are in bytes.' }, { code: hex8(w) }],
    fields: [{ id: 'i', label: 'Instruction', type: 'text', placeholder: 'add x5, x6, x7', width: 260 }],
    check(a) {
      let got;
      try { got = wordOf(String(a.i || '')); } catch (e) { return no(String(e.message).replace(/^Line \d+: /, ''), { i: false }); }
      if ((got >>> 0) === (w >>> 0)) return ok(`Correct: ${text}.`, { i: true });
      return no(`That assembles to ${hex8(got)}, not ${hex8(w)}.`, { i: false });
    },
    solution: [{ code: text }, { p: fieldBreakdown(w) }],
    link: { route: 'datapath', params: { code: b64encode(text) }, text: 'Step it through the Datapath tool' },
  };
}

const MAKERS = { kmap: kmapQuestion, num: numQuestion, fsm: fsmQuestion, dp: dpQuestion };

/** Build the question for a topic and seed. "mix" picks the topic from the seed too. */
export function makeQuestion(topic, seed) {
  const r = rng(seed);
  const t = topic === 'mix' ? pick(r, ['kmap', 'num', 'fsm', 'dp']) : topic;
  return MAKERS[t](r, seed);
}

