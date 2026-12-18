import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { assemble, classSignals, CLASS_KEYS, control, decode, disasm, execute, run, DEMOS, PROGRAMS, TEXTBOOK } from '../src/lib/riscv.js';
import { exec, initial, load, ops } from '../src/tools/datapathModel.js';
import ClassDatapathSvg from '../src/tools/ClassDatapathSvg.jsx';
import DatapathSvg from '../src/tools/DatapathSvg.jsx';

const dec = t => decode(assemble(t).prog[0].word);
const sig = (t, taken) => CLASS_KEYS.map(k => classSignals(dec(t), taken)[k]);

describe('lecture datapath', () => {
  // Order: alu_ctrl, alu_src, reg_write, wr_src, st_en, mem_rw, mem_en, pc_src
  it('matches the two instructions worked on the Week 14 slides', () => {
    expect(sig('add x28, x5, x6')).toEqual(['add', 0, 1, 0, 0, 0, 0, 0]);
    expect(sig('lw x9, 8(x6)')).toEqual(['add', 1, 1, 1, 0, 0, 1, 0]);
    const A = assemble('lw x9, 8(x6)'), regs = Array(32).fill(0);
    regs[6] = 72;
    const x = execute(A, { pc: 0, regs, mem: new Map([[80, 53]]) });
    expect([x.v.ALUResult, x.v.ReadData, x.v.Result, x.v.PCNext]).toEqual([80, 53, 53, 4]);
  });
  it('drives the other instruction types consistently with the drawing', () => {
    expect(sig('sw x9, 8(x6)')).toEqual(['add', 1, 0, null, 1, 1, 1, 0]);
    expect(sig('beq x1, x2, 8', 0)).toEqual(['sub', 0, 0, null, 0, 0, 0, 0]);
    expect(sig('beq x1, x2, 8', 1).at(-1)).toBe(1);
    expect(sig('jal x1, 8').at(-1)).toBe(1);
    expect(sig('jalr x1, 0(x5)').at(-1)).toBe(2);
  });
  it('never drives the shared data bus from two places, and writes only on sw', () => {
    for (const mn of ['add x1, x2, x3', 'addi x1, x2, 3', 'lw x1, 0(x2)', 'sw x1, 0(x2)', 'beq x1, x2, 8', 'jal x1, 8', 'jalr x1, 0(x2)']) {
      const s = classSignals(dec(mn), 0);
      expect(s.st_en && s.mem_en && !s.mem_rw).toBeFalsy();
      expect(!!s.mem_rw).toBe(mn.startsWith('sw'));
    }
  });
});

describe('lecture programs', () => {
  const r = (src, i) => run(src).st.regs[i];
  it('25+N and 25-N, with .section .data and pasted zero-width spaces', () => {
    const src = '.text\naddi x5, x0, 25\u200b\naddi x7, x0, num\nlw x6, 0(x7)\u200b\nadd x28, x5, x6\nsub x29, x5, x6\n\u200b\n.section .data\u200b\nnum: .word 12\n.end\nthis is ignored';
    expect([r(src, 28), r(src, 29)]).toEqual([37, 13]);
  });
  it('multiply with bne', () => {
    expect(r('li a1, 4\nli a2, 3\nli a0, 0\nloop:\nadd a0, a0, a1\naddi a2, a2, -1\nbne a2, x0, loop', 10)).toBe(12);
  });
  it('find the smallest with blt', () => {
    const p = (a, b) => `li t1, ${a}\nli t2, ${b}\naddi a0, x0, 2\nblt t2, t1, done\naddi a0, a0, -1\ndone:\nj done`;
    expect([r(p(5, 3), 10), r(p(3, 5), 10), r(p(-4, 2), 10)]).toEqual([2, 1, 1]);
  });
  it('beq with slli, and NOR from or + xori', () => {
    expect(r('addi s0, zero, 4\naddi s1, zero, 1\nslli s1, s1, 2\nbeq s0, s1, target\naddi s1, s1, 1\nsub s1, s1, s0\ntarget:\nadd s1, s1, s0', 9)).toBe(8);
    expect(r('li s4, 12\nli s5, 10\nor t0, s4, s5\nxori s3, t0, -1', 19)).toBe(~(12 | 10));
  });
  it('encodes the added instructions like the reference assembler', () => {
    const w = t => (assemble(t).prog[0].word >>> 0).toString(16).padStart(8, '0');
    expect([w('slli s1, s1, 2'), w('srai s1, s1, 2'), w('srli x5, x6, 31'), w('xori x19, x5, -1')]).toEqual(['00249493', '4024d493', '01f35293', 'fff2c993']);
    expect([w('bne x12, x0, -8'), w('blt x7, x6, 8'), w('bge x5, x6, 8'), w('jalr x0, 0(x1)')]).toEqual(['fe061ce3', '0063c463', '0062d463', '00008067']);
    expect([w('xor x1, x2, x3'), w('sll x1, x2, x3'), w('srl x1, x2, x3'), w('sra x1, x2, x3')]).toEqual(['003140b3', '003110b3', '003150b3', '403150b3']);
    expect(() => assemble('slli x1, x2, 32')).toThrow(/shift amount 32 is out of range/);
    for (const t of ['srai x9, x9, 2', 'bge x5, x6, 8', 'jalr x1, -4(x5)', 'xori x1, x2, -1']) expect(disasm(null, assemble(t).prog[0].word, 0)).toBe(t);
  });
});

describe('rendering', () => {
  it('draws every instruction at every step with no missing values', () => {
    const states = Object.values(DEMOS).map(d => load(initial(), d.src, d.k)).concat(Object.values(PROGRAMS).map(p => load(initial(), p.code, 0)));
    const cases = new Map();
    for (let s of states) for (let n = 0; s && n < 40; n++) {
      const x = exec(s);
      if (x) cases.set(x.d.mn + x.v.Taken + !x.d.rd, x);
      s = ops.last(s);
    }
    expect(cases.size).toBeGreaterThan(14);
    const bad = [];
    for (const [name, x] of cases) for (let stage = 0; stage <= 5; stage++) {
      const views = [ClassDatapathSvg, ...(x.d.inBook ? [DatapathSvg] : [])];
      views.forEach(V => { if (/NaN|undefined/.test(renderToStaticMarkup(<V x={x} stage={stage} />))) bad.push(`${V.name} ${name} ${stage}`); });
    }
    expect(bad).toEqual([]);
  }, 20000);
  it('keeps the textbook signals for textbook instructions only', () => {
    expect(TEXTBOOK.every(m => control(dec({ lw: 'lw x1, 0(x2)', sw: 'sw x1, 0(x2)', beq: 'beq x1, x2, 8', jal: 'jal x1, 8' }[m] ?? `${m} x1, x2, ${/i$/.test(m) ? 3 : 'x3'}`)).ALUControl !== undefined)).toBe(true);
  });
});
