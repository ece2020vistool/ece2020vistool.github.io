// RV32I subset for the single-cycle datapath: a small assembler, decoder, control unit and
// one-instruction executor. Control signals come in two versions: the ECE 2020 lecture
// datapath (classSignals) and the Harris & Harris Section 7.3 processor (control).

export const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7',
  's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
export const DATA0 = 0x400;
export const STAGES = [['F', 'Fetch'], ['D', 'Decode'], ['E', 'Execute'], ['M', 'Memory'], ['W', 'Write back']];
const OPS = { add: ['R', 51, 0, 0], sub: ['R', 51, 0, 32], slt: ['R', 51, 2, 0], or: ['R', 51, 6, 0], and: ['R', 51, 7, 0],
  addi: ['I', 19, 0], slti: ['I', 19, 2], ori: ['I', 19, 6], andi: ['I', 19, 7], lw: ['L', 3, 2], sw: ['S', 35, 2], beq: ['B', 99, 0], jal: ['J', 111],
  // Used in lecture programs but not part of the textbook's single-cycle processor.
  xor: ['R', 51, 4, 0], sll: ['R', 51, 1, 0], srl: ['R', 51, 5, 0], sra: ['R', 51, 5, 32],
  xori: ['I', 19, 4], slli: ['I', 19, 1, 0], srli: ['I', 19, 5, 0], srai: ['I', 19, 5, 32],
  bne: ['B', 99, 1], blt: ['B', 99, 4], bge: ['B', 99, 5], jalr: ['K', 103, 0] };
export const MNEMONICS = Object.keys(OPS);
export const TEXTBOOK = ['add', 'sub', 'slt', 'or', 'and', 'addi', 'slti', 'ori', 'andi', 'lw', 'sw', 'beq', 'jal'];
const isShift = mn => ['slli', 'srli', 'srai'].includes(mn);

export function reg(s) {
  s = String(s).trim().toLowerCase();
  const m = s.match(/^x(\d{1,2})$/);
  if (m && +m[1] < 32) return +m[1];
  if (s === 'fp') return 8;
  const i = ABI.indexOf(s);
  return i < 0 ? null : i;
}
function num(a) {
  const m = String(a).trim().match(/^([+-]?)(0x[0-9a-f]+|0b[01]+|\d+)$/i);
  if (!m) return null;
  const t = m[2].toLowerCase();
  const v = t.startsWith('0b') ? parseInt(t.slice(2), 2) : Number(t);
  return m[1] === '-' ? -v : v;
}
function expand(mn, a, n, fail) {
  const need = k => { if (a.length !== k) fail(n, `${mn} expects ${k} operand${k === 1 ? '' : 's'}`); };
  switch (mn) {
    case 'nop': need(0); return [{ mn: 'addi', a: ['x0', 'x0', '0'] }];
    case 'mv': need(2); return [{ mn: 'addi', a: [a[0], a[1], '0'] }];
    case 'li': case 'la': need(2); return [{ mn: 'addi', a: [a[0], 'x0', a[1]] }];
    case 'j': need(1); return [{ mn: 'jal', a: ['x0', a[0]] }];
    case 'jal': if (a.length === 1) return [{ mn: 'jal', a: ['x1', a[0]] }]; need(2); break;
    case 'beqz': need(2); return [{ mn: 'beq', a: [a[0], 'x0', a[1]] }];
    case 'bnez': need(2); return [{ mn: 'bne', a: [a[0], 'x0', a[1]] }];
    case 'not': need(2); return [{ mn: 'xori', a: [a[0], a[1], '-1'] }];
    case 'ret': need(0); return [{ mn: 'jalr', a: ['x0', '0(x1)'] }];
    case 'jr': need(1); return [{ mn: 'jalr', a: ['x0', `0(${a[0]})`] }];
    case 'jalr': if (a.length === 3) return [{ mn, a: [a[0], `${a[2]}(${a[1]})`] }]; break;
  }
  if (!Object.hasOwn(OPS, mn)) fail(n, `"${mn}" isn't one of the instructions this tool supports`);
  return [{ mn, a }];
}
function encode(it, labels, val, fail) {
  const { mn, a, n, addr } = it;
  const [f, op, f3 = 0, f7 = 0] = OPS[mn];
  const R = s => { const r = reg(s); if (r === null) fail(n, `"${s}" isn't a register`); return r; };
  const need = k => { if (a.length !== k) fail(n, `${mn} expects ${k} operands`); };
  const rng = (v, lo, hi, w) => { if (v < lo || v > hi) fail(n, `${w} ${v} is out of range (${lo} to ${hi})`); return v; };
  const mo = s => {
    const m = String(s).match(/^(.*)\(\s*(\w+)\s*\)$/);
    if (!m) fail(n, `expected offset(register), got "${s}"`);
    return [m[1].trim() ? val(m[1].trim(), n) : 0, R(m[2])];
  };
  const tgt = t => (t in labels ? labels[t] - addr : val(t, n));
  switch (f) {
    case 'R': need(3); return ((f7 << 25) | (R(a[2]) << 20) | (R(a[1]) << 15) | (f3 << 12) | (R(a[0]) << 7) | op) | 0;
    case 'I': { need(3); const im = isShift(mn) ? (f7 << 5) | rng(val(a[2], n), 0, 31, 'shift amount') : rng(val(a[2], n), -2048, 2047, 'immediate'); return (((im & 0xfff) << 20) | (R(a[1]) << 15) | (f3 << 12) | (R(a[0]) << 7) | op) | 0; }
    case 'K': case 'L': { need(2); const rd = R(a[0]), [im, rs] = mo(a[1]); rng(im, -2048, 2047, 'offset'); return (((im & 0xfff) << 20) | (rs << 15) | (f3 << 12) | (rd << 7) | op) | 0; }
    case 'S': { need(2); const [im, rs] = mo(a[1]); rng(im, -2048, 2047, 'offset'); return ((((im >> 5) & 0x7f) << 25) | (R(a[0]) << 20) | (rs << 15) | (f3 << 12) | ((im & 31) << 7) | op) | 0; }
    case 'B': {
      need(3); const o = rng(tgt(a[2]), -4096, 4094, 'branch offset');
      if (o & 1) fail(n, 'branch offset must be even');
      return ((((o >> 12) & 1) << 31) | (((o >> 5) & 0x3f) << 25) | (R(a[1]) << 20) | (R(a[0]) << 15) | (f3 << 12) | (((o >> 1) & 0xf) << 8) | (((o >> 11) & 1) << 7) | op) | 0;
    }
    case 'J': {
      need(2); const o = rng(tgt(a[1]), -1048576, 1048574, 'jump offset');
      if (o & 1) fail(n, 'jump offset must be even');
      return ((((o >> 20) & 1) << 31) | (((o >> 1) & 0x3ff) << 21) | (((o >> 11) & 1) << 20) | (((o >> 12) & 0xff) << 12) | (R(a[0]) << 7) | op) | 0;
    }
  }
}

/** Assemble source text. Code starts at 0; .data words start at DATA0. Throws "Line n: ..." errors. */
export function assemble(text) {
  const labels = {}, items = [], words = [];
  let seg = 'text', pc = 0, dp = DATA0, ended = false;
  const fail = (n, m) => { throw new Error(`Line ${n}: ${m}`); };
  text.split('\n').forEach((raw, i) => {
    const n = i + 1;
    let s = raw.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/#.*/, '').trim(), m; // slides paste with zero-width spaces
    while ((m = s.match(/^([A-Za-z_][\w.]*)\s*:/))) {
      if (m[1] in labels) fail(n, `label "${m[1]}" is defined twice`);
      labels[m[1]] = seg === 'text' ? pc : dp;
      s = s.slice(m[0].length).trim();
    }
    if (!s || ended) return;
    const mn = s.split(/\s+/)[0].toLowerCase(), rest = s.slice(mn.length).trim(), args = rest ? rest.split(',').map(x => x.trim()) : [];
    const section = mn === '.section' ? rest : mn;
    if (section === '.text') { seg = 'text'; return; }
    if (section === '.data') { seg = 'data'; return; }
    if (mn === '.section') fail(n, 'only .section .text and .section .data are supported');
    if (mn === '.end') { ended = true; return; }
    if (mn === '.globl' || mn === '.global') return;
    if (mn === '.word') {
      if (seg !== 'data') fail(n, '.word belongs in the .data section');
      args.forEach(a => { words.push({ addr: dp, a, n }); dp += 4; });
      return;
    }
    if (seg === 'data') fail(n, 'only .word is supported in .data');
    expand(mn, args, n, fail).forEach(e => {
      items.push({ ...e, addr: pc, n, src: raw.replace(/^\s*[A-Za-z_][\w.]*\s*:/, '').trim() });
      pc += 4;
    });
  });
  const val = (a, n) => { const v = num(a); if (v !== null) return v; if (a in labels) return labels[a]; fail(n, `unknown value or label "${a}"`); };
  const mem = new Map();
  words.forEach(w => mem.set(w.addr, val(w.a, w.n) | 0));
  const prog = items.map(it => ({ ...it, word: encode(it, labels, val, fail) }));
  if (!prog.length) throw new Error('The program has no instructions.');
  const rev = {}, drev = {};
  for (const [k, v] of Object.entries(labels)) { if (v < DATA0) rev[v] ??= k; else drev[v] ??= k; }
  return { prog, mem, rev, drev, byAddr: new Map(prog.map(p => [p.addr, p])), dataEnd: dp };
}

const TYPES = { 3: 'L', 35: 'S', 51: 'R', 99: 'B', 19: 'I', 111: 'J', 103: 'K' };
export const TYPE_NAME = { L: 'I-type load', S: 'S-type store', R: 'R-type', B: 'B-type branch', I: 'I-type ALU', J: 'J-type jump', K: 'I-type jump' };

export function decode(w) {
  const op = w & 127, rd = (w >>> 7) & 31, f3 = (w >>> 12) & 7, rs1 = (w >>> 15) & 31, rs2 = (w >>> 20) & 31, f7 = w >>> 25, t = TYPES[op];
  const iI = w >> 20, iS = ((w >> 25) << 5) | rd;
  const iB = ((w >> 31) << 12) | (((w >>> 7) & 1) << 11) | (((w >>> 25) & 63) << 5) | (((w >>> 8) & 15) << 1);
  const iJ = ((w >> 31) << 20) | (((w >>> 12) & 255) << 12) | (((w >>> 20) & 1) << 11) | (((w >>> 21) & 1023) << 1);
  const mn = t === 'R' ? { 0: f7 ? 'sub' : 'add', 1: 'sll', 2: 'slt', 4: 'xor', 5: f7 ? 'sra' : 'srl', 6: 'or', 7: 'and' }[f3]
    : t === 'I' ? { 0: 'addi', 1: 'slli', 2: 'slti', 4: 'xori', 5: f7 ? 'srai' : 'srli', 6: 'ori', 7: 'andi' }[f3]
      : t === 'B' ? { 0: 'beq', 1: 'bne', 4: 'blt', 5: 'bge' }[f3] : { L: 'lw', S: 'sw', J: 'jal', K: 'jalr' }[t];
  // Shift-by-immediate keeps funct7 in imm[11:5], so its bit fields are drawn differently.
  return { w, op, rd, f3, rs1, rs2, f7, t, mn, iI, iS, iB, iJ, shift: t === 'I' && isShift(mn), fmt: t === 'L' || t === 'K' ? 'I' : t === 'I' && isShift(mn) ? 'SH' : t, inBook: TEXTBOOK.includes(mn) };
}

// Main decoder rows (H&H Table 7.6 style): null = don't care.
export const MAIN_KEYS = ['RegWrite', 'ImmSrc', 'ALUSrc', 'MemWrite', 'ResultSrc', 'Branch', 'ALUOp', 'Jump'];
export const MAIN_WIDTHS = [1, 2, 1, 1, 2, 1, 2, 1];
export const MAIN = { L: [1, 0, 1, 0, 1, 0, 0, 0], S: [0, 1, 1, 1, null, 0, 0, 0], R: [1, null, 0, 0, 0, 0, 2, 0], B: [0, 2, 0, 0, null, 1, 1, 0], I: [1, 0, 1, 0, 0, 0, 2, 0], J: [1, 3, null, 0, 2, 0, null, 1], K: [1, 0, 1, 0, 2, 0, 0, 1] };
export const SIG_WIDTH = { RegWrite: 1, ImmSrc: 2, ALUSrc: 1, MemWrite: 1, ResultSrc: 2, Branch: 1, ALUOp: 2, Jump: 1, ALUControl: 3, PCSrc: 1 };
// Codes 0–5 are the textbook's ALUControl values; the rest only exist in the class version, which names operations.
export const ALU_NAME = { 0: 'add', 1: 'subtract', 2: 'AND', 3: 'OR', 5: 'set less than', 8: 'XOR', 9: 'shift left', 10: 'shift right logical', 11: 'shift right arithmetic' };
export const ALU_SYM = { 0: '+', 1: '−', 2: 'AND', 3: 'OR', 5: '<', 8: 'XOR', 9: 'SLL', 10: 'SRL', 11: 'SRA' };
export const ALU_SHORT = { 0: 'add', 1: 'sub', 2: 'and', 3: 'or', 5: 'slt', 8: 'xor', 9: 'sll', 10: 'srl', 11: 'sra' };
export const DECODER_ROWS = [['lw', 'L', '0000011'], ['sw', 'S', '0100011'], ['R-type', 'R', '0110011'], ['beq', 'B', '1100011'], ['I-type ALU', 'I', '0010011'], ['jal', 'J', '1101111']];
export const ALU_DECODER = [['00', 'x', 'x', '000 (add)', 'lw, sw'], ['01', 'x', 'x', '001 (subtract)', 'beq'], ['10', '000', '00, 01, 10', '000 (add)', 'add, addi'],
  ['10', '000', '11', '001 (subtract)', 'sub'], ['10', '010', 'x', '101 (set less than)', 'slt, slti'], ['10', '110', 'x', '011 (or)', 'or, ori'], ['10', '111', 'x', '010 (and)', 'and, andi']];

// Instruction fields: [name, high bit, low bit, colour]. Loads use the I layout.
export const FIELDS = {
  R: [['funct7', 31, 25, 'F'], ['rs2', 24, 20, 'D'], ['rs1', 19, 15, 'D'], ['funct3', 14, 12, 'F'], ['rd', 11, 7, 'W'], ['opcode', 6, 0, 'E']],
  I: [['imm[11:0]', 31, 20, 'gold'], ['rs1', 19, 15, 'D'], ['funct3', 14, 12, 'F'], ['rd', 11, 7, 'W'], ['opcode', 6, 0, 'E']],
  S: [['imm[11:5]', 31, 25, 'gold'], ['rs2', 24, 20, 'D'], ['rs1', 19, 15, 'D'], ['funct3', 14, 12, 'F'], ['imm[4:0]', 11, 7, 'gold'], ['opcode', 6, 0, 'E']],
  B: [['imm[12|10:5]', 31, 25, 'gold'], ['rs2', 24, 20, 'D'], ['rs1', 19, 15, 'D'], ['funct3', 14, 12, 'F'], ['imm[4:1|11]', 11, 7, 'gold'], ['opcode', 6, 0, 'E']],
  SH: [['funct7', 31, 25, 'F'], ['shamt', 24, 20, 'gold'], ['rs1', 19, 15, 'D'], ['funct3', 14, 12, 'F'], ['rd', 11, 7, 'W'], ['opcode', 6, 0, 'E']],
  J: [['imm[20|10:1|11|19:12]', 31, 12, 'gold'], ['rd', 11, 7, 'W'], ['opcode', 6, 0, 'E']],
};
export const SIG_TEXT = {
  RegWrite: v => (v ? 'write rd' : 'no register write'), ImmSrc: v => ['I-type', 'S-type', 'B-type', 'J-type'][v] ?? 'unused',
  ALUSrc: v => (v == null ? 'unused' : v ? 'SrcB = ImmExt' : 'SrcB = RD2'), MemWrite: v => (v ? 'write data memory' : 'no memory write'),
  ResultSrc: v => ['ALUResult', 'ReadData', 'PCPlus4'][v] ?? 'unused', Branch: v => (v ? 'beq' : 'not a branch'),
  ALUOp: v => ['add (address)', 'subtract (compare)', 'look at funct3/funct7'][v] ?? 'unused', Jump: v => (v ? 'jal' : 'not a jump'),
  ALUControl: v => (v == null ? 'ALU unused' : ALU_NAME[v]), PCSrc: v => (v ? 'PCTarget' : 'PC + 4'),
};


export function control(d) {
  const r = MAIN[d.t], c = {};
  MAIN_KEYS.forEach((k, i) => (c[k] = r[i]));
  const f75 = (d.f7 >> 5) & 1;
  c.ALUControl = c.ALUOp == null ? null : c.ALUOp === 0 ? 0 : c.ALUOp === 1 ? (d.f3 >= 4 ? 5 : 1)
    : { 0: ((d.op >> 5) & 1) && f75 ? 1 : 0, 1: 9, 2: 5, 4: 8, 5: f75 ? 11 : 10, 6: 3, 7: 2 }[d.f3];
  return c;
}
export const alu = (k, a, b) => ({ 0: (a + b) | 0, 1: (a - b) | 0, 2: a & b, 3: a | b, 5: a < b ? 1 : 0, 8: a ^ b, 9: a << (b & 31), 10: (a >>> (b & 31)) | 0, 11: a >> (b & 31) })[k];

/* ---------------- The ECE 2020 lecture datapath ---------------- */
// Signal names, order and mux numbering follow the Week 13–14 slides. null = don't care;
// '–' = the drawing has no setting that does it (jal and jalr would write PC + 4 to rd).
export const CLASS_KEYS = ['alu_ctrl', 'alu_src', 'reg_write', 'wr_src', 'st_en', 'mem_rw', 'mem_en', 'pc_src'];
/** Signals for a decoded instruction; `taken` matters for branches only. */
export function classSignals(d, taken) {
  const t = d.t, c = control(d);
  return {
    alu_ctrl: c.ALUControl == null ? null : ALU_SHORT[c.ALUControl],
    alu_src: t === 'J' ? null : t === 'R' || t === 'B' ? 0 : 1,
    reg_write: t === 'S' || t === 'B' ? 0 : 1,
    wr_src: t === 'L' ? 1 : t === 'R' || t === 'I' ? 0 : t === 'J' || t === 'K' ? '–' : null,
    st_en: t === 'S' ? 1 : 0,
    mem_rw: t === 'S' ? 1 : 0,
    mem_en: t === 'L' || t === 'S' ? 1 : 0,
    pc_src: t === 'K' ? 2 : t === 'J' || (t === 'B' && taken) ? 1 : 0,
  };
}
export const CLASS_TEXT = {
  alu_ctrl: v => (v == null ? 'ALU unused' : `ALU does ${ALU_NAME[Object.keys(ALU_SHORT).find(k => ALU_SHORT[k] === v)]}`),
  alu_src: v => ['Rd Data 2', 'imm32'][v] ?? 'unused', reg_write: v => (v ? 'write rd' : 'no register write'),
  wr_src: v => ['alu_res', 'data from memory'][v] ?? (v === '–' ? 'no mux input for PC + 4 in this drawing' : 'unused'),
  st_en: v => (v ? 'Rd Data 2 drives the data bus' : 'store driver off'), mem_rw: v => (v ? 'write' : 'read'),
  mem_en: v => (v ? 'data memory selected' : 'data memory off'), pc_src: v => ['PC + 4', 'PC + imm32', 'alu_res'][v],
};
// [label, sample instruction, taken]; the table shows "op" where alu_ctrl follows the instruction.
export const CLASS_ROWS = [['R-type', 'R', 0], ['I-type ALU', 'I', 0], ['lw', 'L', 0], ['sw', 'S', 0], ['branch, not taken', 'B', 0], ['branch, taken', 'B', 1], ['jal', 'J', 0], ['jalr', 'K', 0]]
  .map(([label, t, taken]) => {
    const s = classSignals({ t, f3: 0, f7: 0, op: 0 }, taken);
    if (t === 'R' || t === 'I') s.alu_ctrl = 'by instr.';
    if (t === 'B') s.alu_ctrl = 'compare';
    return { label, t, taken, s };
  });

/** Evaluate every datapath signal for the instruction at st.pc (nothing is written). */
export function execute(A, st) {
  const it = A && A.byAddr.get(st.pc);
  if (!it) return null;
  const d = decode(it.word), c = control(d), t = d.t, v = { PC: st.pc, Instr: it.word, PCPlus4: (st.pc + 4) | 0 };
  v.RD1 = st.regs[d.rs1]; v.RD2 = st.regs[d.rs2];
  v.ImmExt = c.ImmSrc == null ? null : [d.iI, d.iS, d.iB, d.iJ][c.ImmSrc];
  if (t !== 'J') { v.SrcA = v.RD1; v.SrcB = c.ALUSrc ? v.ImmExt : v.RD2; v.ALUResult = alu(c.ALUControl, v.SrcA, v.SrcB); v.Zero = v.ALUResult === 0 ? 1 : 0; }
  if (t === 'B' || t === 'J') v.PCTarget = (st.pc + v.ImmExt) | 0;
  if (t === 'K') v.PCTarget = v.ALUResult & ~1;
  if (t === 'B') v.Taken = [v.RD1 === v.RD2, v.RD1 !== v.RD2, , , v.RD1 < v.RD2, v.RD1 >= v.RD2][d.f3] ? 1 : 0;
  c.PCSrc = (c.Branch && v.Taken) || c.Jump ? 1 : 0;
  const cs = classSignals(d, v.Taken);
  let err = '';
  if ((t === 'L' || t === 'S') && (v.ALUResult & 3)) err = `Misaligned address ${v.ALUResult}: lw and sw need a multiple of 4.`;
  if (t === 'L') v.ReadData = st.mem.get(v.ALUResult) ?? 0;
  if (t === 'S') v.WriteData = v.RD2;
  v.Result = c.ResultSrc == null ? null : [v.ALUResult, v.ReadData, v.PCPlus4][c.ResultSrc];
  v.PCNext = c.PCSrc ? v.PCTarget : v.PCPlus4;
  return { it, d, c, cs, t, v, err };
}

/** Commit one instruction at the clock edge. Returns {st, lastW} or null if it cannot run. */
export function commit(A, st) {
  const x = execute(A, st);
  if (!x || x.err) return null;
  const regs = st.regs.slice(), mem = new Map(st.mem);
  let lastW = null;
  if (x.c.RegWrite && x.d.rd) { regs[x.d.rd] = x.v.Result; lastW = { r: x.d.rd }; }
  if (x.c.MemWrite) { mem.set(x.v.ALUResult, x.v.WriteData); lastW = { ...(lastW || {}), a: x.v.ALUResult }; }
  return { st: { pc: x.v.PCNext, regs, mem }, lastW };
}
export const isDone = (x, st) => !x || !!x.err || x.v.PCNext === st.pc;

/** Run until a self-loop ("done: j done"), an error, or maxSteps. */
export function run(src, maxSteps = 10000) {
  const A = assemble(src);
  let st = { pc: 0, regs: Array(32).fill(0), mem: new Map(A.mem) }, steps = 0;
  while (steps < maxSteps) { const x = execute(A, st); if (isDone(x, st)) break; st = commit(A, st).st; steps++; }
  return { A, st, steps };
}

export const hex8 = v => '0x' + (v >>> 0).toString(16).toUpperCase().padStart(8, '0');
export const fmt = v => (v == null ? '–' : String(v | 0).replace('-', '−'));
export const paren = v => (v != null && v < 0 ? `(${fmt(v)})` : fmt(v));
export const bin = (v, n) => (v == null ? 'x'.repeat(n) : (v >>> 0).toString(2).padStart(n, '0').slice(-n));

export function disasm(A, w, addr) {
  const d = decode(w), x = r => 'x' + r, lab = o => (A && A.rev[addr + o]) ?? String(o);
  return { R: `${d.mn} ${x(d.rd)}, ${x(d.rs1)}, ${x(d.rs2)}`, I: `${d.mn} ${x(d.rd)}, ${x(d.rs1)}, ${d.shift ? d.rs2 : d.iI}`, K: `jalr ${x(d.rd)}, ${d.iI}(${x(d.rs1)})`, L: `lw ${x(d.rd)}, ${d.iI}(${x(d.rs1)})`,
    S: `sw ${x(d.rs2)}, ${d.iS}(${x(d.rs1)})`, B: `${d.mn} ${x(d.rs1)}, ${x(d.rs2)}, ${lab(d.iB)}`, J: `jal ${x(d.rd)}, ${lab(d.iJ)}` }[d.t];
}

// One-instruction demos: k = how many set-up instructions run first.
export const DEMOS = {
  lw: { src: `.data\nval: .word 42\n.text\naddi x7, x0, val\nlw x6, 0(x7)`, k: 1 },
  sw: { src: `.data\nslot: .word 0\n.text\naddi x7, x0, slot\naddi x5, x0, 99\nsw x5, 0(x7)`, k: 2 },
  add: { src: `addi x5, x0, 25\naddi x6, x0, 12\nadd x28, x5, x6`, k: 2 },
  sub: { src: `addi x5, x0, 25\naddi x6, x0, 12\nsub x28, x5, x6`, k: 2 },
  and: { src: `addi x5, x0, 12\naddi x6, x0, 10\nand x28, x5, x6`, k: 2 },
  or: { src: `addi x5, x0, 12\naddi x6, x0, 10\nor x28, x5, x6`, k: 2 },
  slt: { src: `addi x5, x0, 25\naddi x6, x0, 12\nslt x28, x6, x5`, k: 2 },
  addi: { src: `addi x5, x0, 25\naddi x6, x5, -7`, k: 1 },
  'beq taken': { src: `addi x5, x0, 7\naddi x6, x0, 7\nbeq x5, x6, target\naddi x9, x0, 1\ntarget: addi x9, x0, 2`, k: 2 },
  'beq not taken': { src: `addi x5, x0, 7\naddi x6, x0, 6\nbeq x5, x6, target\naddi x9, x0, 1\ntarget: addi x9, x0, 2`, k: 2 },
  jal: { src: `jal x1, func\naddi x9, x0, 1\nfunc: addi x10, x0, 5`, k: 0 },
  jalr: { src: `addi x1, x0, 12\njalr x0, 0(x1)\naddi x9, x0, 1\naddi x10, x0, 5`, k: 1 },
};

export const PROGRAMS = {
  tour: { name: 'Tour', code: `# A tour of every instruction type
.data
nums:  .word 12, 30
.text
main:  addi x5, x0, 25      # I-type ALU
       addi x7, x0, nums    # x7 = address of nums
       lw   x6, 0(x7)       # load: x6 = 12
       add  x28, x5, x6     # R-type
       sub  x29, x5, x6
       slt  x30, x6, x5     # 12 < 25, so 1
       sw   x28, 4(x7)      # store 37
       beq  x5, x6, skip    # not taken
       jal  x1, func        # jump and link
skip:  j    done
func:  or   x31, x5, x6
       beq  x0, x0, skip    # always taken
done:  j    done
` },
  sum: { name: 'Sum an array', code: `# Add the five words in arr; store the total in sum
.data
arr:  .word 7, -3, 12, 5, 9
sum:  .word 0
.text
      addi t0, x0, arr     # pointer
      addi t1, x0, 5       # words left
      addi t2, x0, 0       # running total
loop: beq  t1, x0, end
      lw   t3, 0(t0)
      add  t2, t2, t3
      addi t0, t0, 4       # next word
      addi t1, t1, -1
      j    loop
end:  addi t4, x0, sum
      sw   t2, 0(t4)
done: j    done
` },
  mul: { name: 'Multiply by adding', code: `# x10 = 6 × 7 by repeated addition
.text
      addi x5, x0, 6       # multiplicand
      addi x6, x0, 7       # counter
      addi x10, x0, 0      # product
loop: beq  x6, x0, done
      add  x10, x10, x5
      addi x6, x6, -1
      j    loop
done: j    done
` },
  min: { name: 'Min with blt', code: `# x10 = 1 if x5 is smaller, 2 if x6 is smaller
.text
      addi x5, x0, 14
      addi x6, x0, 9
      addi x10, x0, 2      # guess x6
      blt  x6, x5, done    # x6 < x5, so keep 2
      addi x10, x0, 1
done: j    done
` },
  max: { name: 'Max with slt', code: `# x10 = max(x5, x6) using slt and beq
.text
      addi x5, x0, 14
      addi x6, x0, 23
      slt  x7, x5, x6      # x7 = 1 if x5 < x6
      add  x10, x5, x0     # guess x5
      beq  x7, x0, done
      add  x10, x6, x0     # x6 was bigger
done: j    done
` },
};
