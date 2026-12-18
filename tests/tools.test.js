import { describe, expect, it } from 'vitest';
import { readings, rippleAdd, signed, resize } from '../src/lib/numbers.js';
import { MACHINES, simulate, equations, parseSeq } from '../src/lib/fsm.js';
import { assemble, control, decode, run, PROGRAMS, DEMOS, MAIN, hex8 } from '../src/lib/riscv.js';
import { parseValue } from '../src/tools/Numbers.jsx';
import { initial, ops, demo, program } from '../src/tools/datapathModel.js';

describe('number systems', () => {
  it('reads 0xFA three ways', () => {
    expect(readings(0xFA, 8)).toEqual({ u: 250, t: -6, sm: -122 });
  });
  it('detects signed overflow in 100 + 60 (8 bits)', () => {
    const r = rippleAdd(100, 60, 8);
    expect(signed(r.sum, 8)).toBe(-96);
    expect(r.overflow).toBe(1);
    expect(r.cout).toBe(0);
  });
  it('agrees with integer arithmetic for every 4-bit add and subtract', () => {
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) for (const sub of [false, true]) {
      const r = rippleAdd(a, b, 4, sub), ta = signed(a, 4), tb = signed(b, 4), want = sub ? ta - tb : ta + tb;
      expect(r.sum).toBe(((sub ? a - b : a + b) + 32) & 15);
      expect(r.overflow).toBe(want < -8 || want > 7 ? 1 : 0);
    }
  });
  it('parses values for each reading', () => {
    expect(parseValue('-6', { w: 8, f: 0, int: 'two' }).x).toBe(0xFA);
    expect(parseValue('-6', { w: 8, f: 0, int: 'sm' }).x).toBe(0x86);
    expect(parseValue('200', { w: 8, f: 0, int: 'two' }).int).toBe('u');
    expect(parseValue('3.25', { w: 8, f: 2, int: 'two' }).x).toBe(13);
    expect(() => parseValue('128', { w: 8, f: 0, int: 'sm' })).toThrow(/sign\/magnitude/);
  });
  it('sign-extends when widening', () => {
    expect(resize(0xA, 4, 8, 'two')).toBe(0xFA);
    expect(resize(0xA, 4, 8, 'sm')).toBe(0x82);
  });
});

describe('FSMs', () => {
  const X = s => parseSeq(MACHINES.moore101, s);
  it('Moore 101 detector visits S1 S2 S3 S2 S3 S1 S2 S3', () => {
    const { states, outs } = simulate(MACHINES.moore101, X('1 0 1 0 1 1 0 1'));
    expect(states.map(s => 'S' + s).join(' ')).toBe('S1 S2 S3 S2 S3 S1 S2 S3');
    expect(outs.map(o => o[0])).toEqual([0, 0, 0, 1, 0, 1, 0, 0]);
  });
  it('Mealy output rises a cycle earlier than Moore', () => {
    const { outs } = simulate(MACHINES.mealy101, X('1 0 1 0 1'));
    expect(outs.map(o => o[0])).toEqual([0, 0, 1, 0, 1]);
  });
  it('traffic light equations match Harris & Harris', () => {
    const e = equations(MACHINES.traffic);
    // S1' = S1 xor S0 = S1'S0 + S1S0'; S0' = S1'S0'TA' + S1S0'TB'
    expect(e.next.map(x => x.cover.map(c => [c.v, c.m]))).toEqual([
      expect.arrayContaining([[0b0100, 0b0011], [0b1000, 0b0011]]),
      expect.arrayContaining([[0b0000, 0b0001], [0b1000, 0b0010]]),
    ]);
    expect(e.outs.find(o => o.name === 'LA1').cover).toEqual([{ v: 2, m: 1 }]); // LA1 = S1
  });
});

describe('RISC-V datapath', () => {
  const reg = (st, r) => st.regs[r];
  it('runs the example programs', () => {
    expect(reg(run(PROGRAMS.max.code).st, 10)).toBe(23);
    expect(reg(run(PROGRAMS.mul.code).st, 10)).toBe(42);
    const sum = run(PROGRAMS.sum.code);
    expect(sum.st.mem.get(1044)).toBe(30); // sum: .word sits after the five array words
    const tour = run(PROGRAMS.tour.code).st;
    expect([reg(tour, 28), reg(tour, 29), reg(tour, 30), reg(tour, 31)]).toEqual([37, 13, 1, 29]);
    expect(tour.mem.get(1028)).toBe(37);
  });
  it('encodes like the reference assembler', () => {
    const w = t => hex8(assemble(t).prog[0].word);
    expect(w('add x28, x5, x6')).toBe('0x00628E33');
    expect(w('sub x29, x5, x6')).toBe('0x40628EB3');
    expect(w('lw x6, 0(x7)')).toBe('0x0003A303');
    expect(w('sw x28, 4(x7)')).toBe('0x01C3A223');
    expect(w('addi x5, x0, 25')).toBe('0x01900293');
    expect(w('beq x5, x6, 12')).toBe('0x00628663');
    expect(w('jal x1, 8')).toBe('0x008000EF');
  });
  it('main decoder rows and ALU control', () => {
    expect(MAIN.L).toEqual([1, 0, 1, 0, 1, 0, 0, 0]);
    const c = t => control(decode(assemble(t).prog[0].word));
    expect(c('sub x1, x2, x3').ALUControl).toBe(1);
    expect(c('addi x1, x2, -3').ALUControl).toBe(0);
    expect(c('slti x1, x2, 3').ALUControl).toBe(5);
    expect(c('and x1, x2, x3').ALUControl).toBe(2);
    expect(c('beq x1, x2, 8').ALUControl).toBe(1);
  });
  it('reports assembly errors by line', () => {
    expect(() => assemble('addi x5, x0, 5000')).toThrow(/Line 1: immediate 5000 is out of range/);
    expect(() => assemble('mul x1, x2, x3')).toThrow(/isn't one of the instructions this tool supports/);
  });
  it('steps through stages and back', () => {
    let s = initial();
    expect(s.setup).toEqual(['addi x5, x0, 25', 'addi x6, x0, 12']);
    for (let i = 0; i < 4; i++) s = ops.next(s);
    expect(s.stage).toBe(4);
    expect(ops.next(s)).toBeNull(); // single instruction ends at write back
    s = ops.beforePlay(s);
    expect(s.stage).toBe(-1);
    expect(ops.next(s, true).stage).toBe(0); // the first Play tick shows Fetch
    expect(ops.next(s).stage).toBe(1); // paused before that tick: Fetch is already on screen, so Next goes to Decode
    let p = program(s, 'mul');
    expect(p.stage).toBe(5);
    p = ops.last(p); p = ops.last(p);
    expect(p.hist.length).toBe(2);
    p = ops.prev(p); expect(p.stage).toBe(4);
    p = ops.prev(p); expect(p.stage).toBe(3);
    for (const k of Object.keys(DEMOS)) expect(demo(s, k).A).toBeTruthy();
  });
});
