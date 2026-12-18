// The single-cycle datapath drawing (after Harris & Harris Figure 7.15, simplified).
import { bin, fmt, hex8, SIG_WIDTH } from '../lib/riscv.js';

const is = (...ts) => x => (ts.includes(x.t) ? 1 : 0);
export const usesRs1 = is('R', 'I', 'L', 'S', 'B', 'K'), usesRs2 = is('R', 'S', 'B');
export const writesReg = x => (x.c.RegWrite ? 1 : 0);
export const usesMem = is('L', 'S');
const TGT = is('B', 'J'), IMM = x => (x.t !== 'R' ? 1 : 0), one = () => 1;

// s = stage colour; f(x) → 0 unused, 1 used, 2 computed but not selected (dashed).
const WIRES = [
  { id: 'pcnext', s: 'W', p: [[64, 245], [88, 245]], f: one }, { id: 'pcout', s: 'F', p: [[138, 245], [175, 245]], f: one },
  { id: 'pcadd', s: 'F', p: [[156, 245], [156, 85], [180, 85]], f: one, j: 1 }, { id: 'four', s: 'F', p: [[160, 115], [180, 115]], f: one },
  { id: 'pc4mux', s: 'F', p: [[230, 100], [245, 100], [245, 45], [10, 45], [10, 225], [40, 225]], f: x => (x.c.PCSrc === 0 ? 1 : x.t === 'B' ? 2 : 0) },
  { id: 'pc4res', s: 'W', p: [[245, 100], [245, 150], [950, 150], [950, 250], [985, 250]], f: x => (x.c.ResultSrc === 2 ? 1 : 0), j: 1 },
  { id: 'instr', s: 'F', p: [[290, 265], [320, 265]], f: one, e: 0 }, { id: 'bus', s: 'D', p: [[320, 60], [320, 400]], f: one, e: 0 },
  { id: 'ctrl', s: 'D', p: [[320, 60], [400, 60]], f: one },
  { id: 'a1', s: 'D', p: [[320, 215], [370, 215]], f: usesRs1, j: 1 }, { id: 'a2', s: 'D', p: [[320, 245], [370, 245]], f: usesRs2, j: 1 },
  { id: 'a3', s: 'D', p: [[320, 275], [370, 275]], f: writesReg, j: 1 },
  { id: 'ext', s: 'D', p: [[320, 400], [380, 400]], f: IMM }, { id: 'rd1', s: 'D', p: [[520, 215], [635, 215]], f: usesRs1 },
  { id: 'rd2', s: 'D', p: [[520, 245], [540, 245]], f: usesRs2, e: 0 }, { id: 'rd2b', s: 'D', p: [[540, 245], [585, 245]], f: x => (x.c.ALUSrc === 0 ? 1 : 0) },
  { id: 'rd2wd', s: 'M', p: [[540, 245], [540, 330], [765, 330], [765, 295], [780, 295]], f: is('S'), j: 1 },
  { id: 'imm', s: 'D', p: [[490, 400], [525, 400]], f: IMM, e: 0 }, { id: 'immb', s: 'E', p: [[525, 400], [525, 285], [585, 285]], f: x => (x.c.ALUSrc === 1 ? 1 : 0), j: 1 },
  { id: 'immadd', s: 'E', p: [[525, 400], [635, 400]], f: TGT }, { id: 'srcb', s: 'E', p: [[607, 265], [635, 265]], f: usesRs1 },
  { id: 'alu', s: 'E', p: [[705, 240], [745, 240]], f: usesRs1, e: 0 }, { id: 'alumem', s: 'M', p: [[745, 240], [780, 240]], f: is('L', 'S') },
  { id: 'alures', s: 'W', p: [[745, 240], [745, 170], [960, 170], [960, 190], [985, 190]], f: is('R', 'I'), j: 1 },
  { id: 'zero', s: 'E', p: [[670, 195], [670, 80], [600, 80]], f: is('B') },
  { id: 'pctgt', s: 'E', p: [[156, 245], [156, 470], [615, 470], [615, 440], [635, 440]], f: TGT, j: 1 },
  { id: 'tgtmux', s: 'E', p: [[695, 420], [740, 420], [740, 492], [20, 492], [20, 265], [40, 265]], f: x => (x.c.PCSrc === 1 ? 1 : x.t === 'B' ? 2 : 0) },
  { id: 'rdata', s: 'M', p: [[910, 260], [925, 260], [925, 220], [985, 220]], f: is('L') },
  { id: 'result', s: 'W', p: [[1011, 220], [1040, 220], [1040, 512], [345, 512], [345, 300], [370, 300]], f: writesReg },
];
const TAGS = [
  { w: ['pcout'], x: 113, y: 286, s: 'F', t: x => 'PC = ' + fmt(x.v.PC) }, { w: ['instr'], x: 232, y: 344, s: 'F', t: x => hex8(x.v.Instr) },
  { w: ['pc4mux', 'pc4res'], x: 245, y: 73, s: 'F', t: x => fmt(x.v.PCPlus4) }, { w: ['rd1'], x: 560, y: 207, s: 'D', t: x => fmt(x.v.RD1) },
  { w: ['rd2'], x: 562, y: 237, s: 'D', t: x => fmt(x.v.RD2) }, { w: ['imm'], x: 435, y: 440, s: 'D', t: x => fmt(x.v.ImmExt) },
  { w: ['alu'], x: 725, y: 232, s: 'E', t: x => fmt(x.v.ALUResult) }, { w: ['rd2wd'], x: 700, y: 322, s: 'M', t: x => fmt(x.v.WriteData) },
  { w: ['rdata'], x: 952, y: 212, s: 'M', t: x => fmt(x.v.ReadData) }, { w: ['tgtmux'], x: 718, y: 412, s: 'E', t: x => fmt(x.v.PCTarget) },
  { w: ['result'], x: 690, y: 506, s: 'W', t: x => fmt(x.v.Result) }, { w: ['zero'], x: 676, y: 130, s: 'E', a: 'start', t: x => `Zero = ${x.v.Zero}` },
];
const CTAGS = [['PCSrc', 52, 202], ['RegWrite', 445, 188], ['ImmSrc', 435, 375], ['ALUSrc', 590, 318], ['ALUControl', 682, 318], ['MemWrite', 845, 192], ['ResultSrc', 998, 166]];

export function wireState(w, x, stage) {
  if (!x) return 'off';
  const s = w.f(x);
  if (!s) return 'off';
  const i = 'FDEMW'.indexOf(w.s);
  if (stage < 5 && i > stage) return 'off';
  return (s === 2 ? 'alt' : 'on') + (stage < 5 && i === stage ? ' cur' : '');
}

export function Wire({ w, cls }) {
  const pts = w.p.slice();
  let arrow = null;
  if (w.e !== 0) {
    const [a, b] = pts.slice(-2), dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]), [x, y] = b;
    arrow = <polygon points={`${x},${y} ${x - dx * 9 - dy * 4.5},${y - dy * 9 - dx * 4.5} ${x - dx * 9 + dy * 4.5},${y - dy * 9 + dx * 4.5}`} />;
    pts[pts.length - 1] = [x - dx * 6, y - dy * 6];
  }
  return (
    <g className={`wg ${w.s} ${cls}`}>
      <polyline points={pts.map(p => p.join(',')).join(' ')} />
      {arrow}
      {w.j && cls !== 'off' ? <circle cx={w.p[0][0]} cy={w.p[0][1]} r="3.6" /> : null}
    </g>
  );
}

const mono = { font: "500 12px 'Roboto Mono',monospace" };

export default function DatapathSvg({ x, stage }) {
  const S = {};
  WIRES.forEach(w => (S[w.id] = wireState(w, x, stage)));
  // Draw unused wires first so highlighted ones sit on top.
  const wires = WIRES.slice().sort((a, b) => (S[a.id] !== 'off') - (S[b.id] !== 'off'));
  const used = { pcmux: 1, pc: 1, im: 1, add4: 1, ctrl: 1, rf: 1, ext: x && IMM(x), srcb: x && usesRs1(x), alu: x && usesRs1(x), tgt: x && TGT(x), dmem: x && usesMem(x), res: x && writesReg(x) };
  const comp = k => 'comp' + (!x || !used[k] ? ' dim' : '');
  const sh = stage >= 1 && x;
  return (
    <svg className="dps" viewBox="0 0 1060 530" role="img" aria-label="Single-cycle RISC-V datapath with PC, instruction memory, register file, extend unit, ALU, data memory, result multiplexer and control unit; wires used by the current instruction are highlighted.">
      <g>{wires.map(w => <Wire key={w.id} w={w} cls={S[w.id]} />)}</g>
      <g className={comp('pcmux')}><path d="M40 210 L64 220 L64 270 L40 280 Z" /><text className="pin" x="45" y="229">0</text><text className="pin" x="45" y="269">1</text></g>
      <g className={comp('pc')}><rect x="88" y="225" width="50" height="40" rx="3" /><path className="clk" d="M106 265 L113 258 L120 265" /><text className="nm" x="113" y="250" textAnchor="middle">PC</text></g>
      <g className={comp('im')}><rect x="175" y="205" width="115" height="120" rx="3" /><text className="nm" x="236" y="258" textAnchor="middle">Instruction</text>
        <text className="nm" x="236" y="275" textAnchor="middle">Memory</text><text className="pin" x="181" y="249">A</text><text className="pin" x="284" y="269" textAnchor="end">RD</text></g>
      <g className={comp('add4')}><rect x="180" y="70" width="50" height="60" rx="3" /><text x="205" y="107" textAnchor="middle" style={{ fontSize: 22 }}>+</text></g>
      <text x="154" y="119" textAnchor="end" style={{ fontSize: 13, fill: 'var(--ink)' }}>4</text>
      <g className={comp('ctrl')}><rect x="400" y="15" width="200" height="95" rx="16" /><text className="nm" x="500" y="48" textAnchor="middle">Control Unit</text>
        <text className="pin" x="500" y="68" textAnchor="middle">main decoder · ALU decoder</text><text className="pin" x="500" y="86" textAnchor="middle">in: op, funct3, funct7[5], Zero</text></g>
      <g className={comp('rf')}><rect x="370" y="195" width="150" height="120" rx="3" /><text className="nm" x="462" y="256" textAnchor="middle">Register</text>
        <text className="nm" x="462" y="273" textAnchor="middle">File</text>
        <text className="pin" x="376" y="219">A1</text><text className="pin" x="376" y="249">A2</text><text className="pin" x="376" y="279">A3</text><text className="pin" x="376" y="304">WD3</text>
        <text className="pin" x="514" y="219" textAnchor="end">RD1</text><text className="pin" x="514" y="249" textAnchor="end">RD2</text><text className="pin" x="445" y="208" textAnchor="middle">WE3</text>
        <text x="396" y="219" style={mono}>{sh && usesRs1(x) ? 'x' + x.d.rs1 : ''}</text>
        <text x="396" y="249" style={mono}>{sh && usesRs2(x) ? 'x' + x.d.rs2 : ''}</text>
        <text x="396" y="279" style={mono}>{sh && writesReg(x) ? 'x' + x.d.rd : ''}</text></g>
      <g className={comp('ext')}><rect x="380" y="382" width="110" height="36" rx="3" /><text className="nm" x="435" y="405" textAnchor="middle">Extend</text></g>
      <g className={comp('srcb')}><path d="M585 228 L607 238 L607 292 L585 302 Z" /><text className="pin" x="589" y="249">0</text><text className="pin" x="589" y="289">1</text></g>
      <g className={comp('alu')}><path d="M635 180 L705 210 L705 270 L635 300 L635 255 L650 240 L635 225 Z" /><text className="nm" x="677" y="245" textAnchor="middle">ALU</text></g>
      <g className={comp('tgt')}><rect x="635" y="385" width="60" height="70" rx="3" /><text x="665" y="427" textAnchor="middle" style={{ fontSize: 22 }}>+</text></g>
      <g className={comp('dmem')}><rect x="780" y="200" width="130" height="120" rx="3" /><text className="nm" x="845" y="258" textAnchor="middle">Data</text>
        <text className="nm" x="845" y="275" textAnchor="middle">Memory</text><text className="pin" x="786" y="244">A</text><text className="pin" x="786" y="299">WD</text>
        <text className="pin" x="904" y="264" textAnchor="end">RD</text><text className="pin" x="845" y="214" textAnchor="middle">WE</text></g>
      <g className={comp('res')}><path d="M985 175 L1011 187 L1011 253 L985 265 Z" /><text className="pin" x="990" y="194">0</text><text className="pin" x="990" y="224">1</text><text className="pin" x="990" y="254">2</text></g>
      <text className="cap" x="345" y="209" textAnchor="middle">19:15</text><text className="cap" x="345" y="239" textAnchor="middle">24:20</text>
      <text className="cap" x="345" y="269" textAnchor="middle">11:7</text><text className="cap" x="350" y="394" textAnchor="middle">31:7</text>
      <text className="cap" x="360" y="54" textAnchor="middle">6:0, 14:12, 30</text>
      <text className="cap" x="300" y="465">PC</text><text className="cap" x="300" y="487">PCTarget</text><text className="cap" x="300" y="507">Result</text>
      <text className="cap" x="600" y="144">PCPlus4</text><text className="cap" x="548" y="345">WriteData</text>
      <text className="cap" x="631" y="209" textAnchor="end">SrcA</text><text className="cap" x="631" y="259" textAnchor="end">SrcB</text><text className="cap" x="913" y="276">ReadData</text>
      <g>
        {x && TAGS.filter(t => t.w.some(id => S[id] !== 'off')).map(t => {
          const txt = t.t(x), w = txt.length * 7.3 + 10, x0 = t.a === 'start' ? t.x : t.x - w / 2;
          return <g key={t.w[0]} className="tag" style={{ color: `var(--${t.s})` }}><rect x={x0} y={t.y - 13} width={w} height="18" rx="4" /><text x={x0 + w / 2} y={t.y} textAnchor="middle">{txt}</text></g>;
        })}
        {x && stage >= 1 && CTAGS.map(([k, cx, cy]) => <text key={k} className="ctag" x={cx} y={cy} textAnchor="middle">{k} {bin(x.c[k], SIG_WIDTH[k])}</text>)}
      </g>
    </svg>
  );
}
