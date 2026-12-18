// The datapath drawn in the ECE 2020 lectures (Weeks 13–14): same blocks, names and mux numbering.
import { fmt, hex8 } from '../lib/riscv.js';
import { usesMem, usesRs1, usesRs2, Wire, wireState } from './DatapathSvg.jsx';

const one = () => 1, is = (...ts) => x => (ts.includes(x.t) ? 1 : 0), sig = (k, v) => x => (x.cs[k] === v ? 1 : 0);
const IMM = x => (x.t !== 'R' ? 1 : 0), wr = x => x.cs.reg_write;
const TGT = is('B', 'J');
/** PC-mux inputs: selected, computed but not selected (dashed), or not computed. */
const pcIn = (n, on) => x => (on(x) ? (x.cs.pc_src === n ? 1 : 2) : 0);
const writesBack = x => (x.cs.wr_src === 0 || x.cs.wr_src === 1 ? 1 : 0);

// s = stage colour; f(x) → 0 unused, 1 used, 2 computed but not selected (dashed); e: 0 = no arrowhead; j = junction dot.
const WIRES = [
  { id: 'pcnext', s: 'W', p: [[272, 204], [312, 204], [312, 118], [25, 118], [25, 346], [62, 346]], f: one },
  { id: 'pc', s: 'F', p: [[142, 346], [186, 346]], f: one },
  { id: 'pcadd', s: 'F', p: [[164, 346], [164, 301], [186, 301]], f: one, j: 1 }, { id: 'four', s: 'F', p: [[112, 268], [186, 268]], f: one },
  { id: 'sum4', s: 'F', p: [[216, 284], [234, 284], [234, 223], [252, 223]], f: pcIn(0, one) },
  { id: 'pcimm', s: 'E', p: [[164, 301], [164, 220], [186, 220]], f: TGT, j: 1 }, { id: 'immadd', s: 'E', p: [[100, 187], [186, 187]], f: TGT },
  { id: 'sumimm', s: 'E', p: [[216, 204], [252, 204]], f: pcIn(1, TGT) }, { id: 'alupc', s: 'E', p: [[100, 152], [234, 152], [234, 185], [252, 185]], f: is('K') },
  { id: 'instr', s: 'F', p: [[265, 370], [363, 370]], f: one }, { id: 'ibus', s: 'D', p: [[282, 370], [282, 468]], f: one, e: 0, j: 1 },
  { id: 'f1', s: 'D', p: [[282, 397], [336, 397]], f: usesRs1, e: 0 }, { id: 'f2', s: 'D', p: [[282, 421], [336, 421]], f: usesRs2, e: 0 },
  { id: 'f3', s: 'D', p: [[282, 445], [336, 445]], f: wr, e: 0 }, { id: 'f4', s: 'D', p: [[282, 468], [336, 468]], f: IMM, e: 0 },
  { id: 'a1', s: 'D', p: [[424, 57], [480, 57]], f: usesRs1 }, { id: 'a2', s: 'D', p: [[424, 85], [480, 85]], f: usesRs2 }, { id: 'a3', s: 'D', p: [[424, 115], [480, 115]], f: wr },
  { id: 'rd1', s: 'D', p: [[640, 57], [775, 57]], f: usesRs1 }, { id: 'rd2', s: 'D', p: [[640, 85], [690, 85], [690, 115]], f: usesRs2, e: 0 },
  { id: 'rd2b', s: 'D', p: [[690, 115], [735, 115]], f: sig('alu_src', 0), j: 1 },
  { id: 'rd2st', s: 'M', p: [[690, 115], [690, 178], [816, 178]], f: is('S') },
  { id: 'immin', s: 'D', p: [[534, 235], [560, 235]], f: IMM },
  { id: 'imm', s: 'D', p: [[642, 235], [712, 235], [712, 143], [735, 143]], f: x => (x.cs.alu_src === 1 ? 1 : 0) },
  { id: 'immout', s: 'D', p: [[642, 235], [672, 235]], f: TGT, e: 0 },
  { id: 'srcb', s: 'E', p: [[757, 129], [775, 129]], f: usesRs1 },
  { id: 'alu', s: 'E', p: [[850, 94], [880, 94]], f: is('R', 'I', 'L', 'S', 'K'), e: 0 }, { id: 'addr', s: 'M', p: [[880, 94], [930, 94]], f: usesMem },
  { id: 'aluwr', s: 'W', p: [[880, 94], [880, 264], [858, 264]], f: sig('wr_src', 0), j: 1 },
  { id: 'store', s: 'M', p: [[838, 178], [930, 178]], f: is('S') },
  { id: 'load', s: 'M', p: [[930, 178], [905, 178]], f: is('L'), e: 0 }, { id: 'loadwr', s: 'M', p: [[905, 178], [905, 290], [858, 290]], f: is('L'), j: 1 },
  { id: 'back', s: 'W', p: [[836, 277], [432, 277], [432, 143], [480, 143]], f: writesBack },
];
const TAGS = [
  { w: ['pc'], x: 102, y: 402, s: 'F', t: x => 'PC = ' + fmt(x.v.PC) }, { w: ['instr'], x: 226, y: 488, s: 'F', t: x => hex8(x.v.Instr) },
  { w: ['pcnext'], x: 168, y: 122, s: 'W', t: x => 'PC⁺ = ' + fmt(x.v.PCNext) },
  { w: ['rd1'], x: 692, y: 49, s: 'D', t: x => fmt(x.v.RD1) }, { w: ['rd2'], x: 668, y: 80, s: 'D', t: x => fmt(x.v.RD2) },
  { w: ['imm', 'immout'], x: 678, y: 255, s: 'D', t: x => fmt(x.v.ImmExt) }, { w: ['alu'], x: 892, y: 84, s: 'E', t: x => fmt(x.v.ALUResult) },
  { w: ['store'], x: 884, y: 196, s: 'M', t: x => fmt(x.v.WriteData) }, { w: ['loadwr'], x: 893, y: 313, s: 'M', t: x => fmt(x.v.ReadData) },
  { w: ['back'], x: 620, y: 282, s: 'W', t: x => fmt(x.v.Result) },
];
// Where each control signal enters its block: [name, text x, text y, pin line].
const CTAGS = [['pc_src', 262, 262, 'M262 237V249'], ['reg_write', 492, 232, 'M500 206V219'], ['alu_src', 744, 92, 'M746 95V106'], ['alu_ctrl', 812, 22, 'M812 26V47'],
  ['st_en', 826, 212, 'M826 185V199'], ['wr_src', 847, 328, 'M847 299V314'], ['mem_rw', 944, 288, 'M950 264V275'], ['mem_en', 1016, 288, 'M1010 264V275']];

export const sigVal = (k, cs) => cs[k] ?? 'X';

export default function ClassDatapathSvg({ x, stage }) {
  const S = {};
  WIRES.forEach(w => (S[w.id] = wireState(w, x, stage)));
  const wires = WIRES.slice().sort((a, b) => (S[a.id] !== 'off') - (S[b.id] !== 'off'));
  const used = { ext: x && IMM(x), mux: x && usesRs1(x), alu: x && usesRs1(x), tgt: x && TGT(x), st: x && x.cs.st_en, dmem: x && usesMem(x), wr: x && writesBack(x) };
  const comp = k => 'comp' + (!x || (k in used && !used[k]) ? ' dim' : '');
  const sh = x && stage >= 1, R = (u, r, n) => (sh && u(x) ? `${n} = x${r}` : n);
  const cap = (tx, ty, t, a = 'start') => <text className="cap" x={tx} y={ty} textAnchor={a}>{t}</text>;
  return (
    <svg className="dps" viewBox="0 0 1070 500" role="img" aria-label="ECE 2020 lecture datapath: program counter with its adders and pc_src mux, instruction memory, instruction decoding, register file, sign extend, ALU, store driver, data memory and write-back mux; wires used by the current instruction are highlighted.">
      <g>{wires.map(w => <Wire key={w.id} w={w} cls={S[w.id]} />)}</g>
      <g className={comp('pc')}><rect x="62" y="326" width="80" height="56" rx="3" /><path className="clk" d="M62 362 L71 368 L62 374" /><text className="nm" x="104" y="350" textAnchor="middle">Program</text><text className="nm" x="106" y="367" textAnchor="middle">Counter</text></g>
      <g className={comp('a4')}><path d="M186 253 L216 270 L216 299 L186 316 L186 290 L193 284.5 L186 279 Z" /><text x="206" y="290" textAnchor="middle" style={{ fontSize: 16 }}>+</text></g>
      <g className={comp('tgt')}><path d="M186 172 L216 189 L216 218 L186 235 L186 209 L193 203.5 L186 198 Z" /><text x="206" y="209" textAnchor="middle" style={{ fontSize: 16 }}>+</text></g>
      <g className={comp('pcmux')}><path d="M252 167 L272 178 L272 230 L252 241 Z" /><text className="pin" x="257" y="189">2</text><text className="pin" x="257" y="208">1</text><text className="pin" x="257" y="227">0</text></g>
      <g className={comp('im')}><rect x="186" y="326" width="79" height="142" rx="3" /><text className="pin" x="192" y="350">Addr</text><text className="pin" x="260" y="374" textAnchor="end">Instr</text>
        <text className="nm" x="226" y="440" textAnchor="middle" style={{ fontSize: 13 }}>Instruction</text><text className="nm" x="226" y="457" textAnchor="middle" style={{ fontSize: 13 }}>Memory</text></g>
      <g className={comp('dec')}><rect x="363" y="321" width="84" height="147" rx="3" /><text className="nm" x="405" y="440" textAnchor="middle" style={{ fontSize: 13 }}>Instruction</text><text className="nm" x="405" y="457" textAnchor="middle" style={{ fontSize: 13 }}>Decoding</text></g>
      <g className={comp('rf')}><rect x="480" y="29" width="160" height="177" rx="3" />
        <text className="pin" x="487" y="61">Rd Adr 1</text><text className="pin" x="487" y="89">Rd Adr 2</text><text className="pin" x="487" y="119">Wr Adr</text><text className="pin" x="487" y="147">Wr Data</text>
        <text className="pin" x="634" y="61" textAnchor="end">Rd Data 1</text><text className="pin" x="634" y="89" textAnchor="end">Rd Data 2</text><text className="pin" x="500" y="201" textAnchor="middle">Wen</text>
        <path className="clk" d="M480 163 L489 169 L480 175" /><text className="nm" x="584" y="194" textAnchor="middle">Register File</text></g>
      <g className={comp('ext')}><rect x="560" y="222" width="82" height="26" rx="3" /><text className="nm" x="601" y="240" textAnchor="middle" style={{ fontSize: 13 }}>Sign Ext.</text></g>
      <g className={comp('mux')}><path d="M735 101 L757 112 L757 146 L735 157 Z" /><text className="pin" x="740" y="119">0</text><text className="pin" x="740" y="147">1</text></g>
      <g className={comp('alu')}><path d="M775 29 L850 65 L850 123 L775 157 L775 108 L790 93 L775 78 Z" /><text className="nm" x="822" y="99" textAnchor="middle">ALU</text></g>
      <g className={comp('st')}><path d="M816 167 L838 178 L816 189 Z" /></g>
      <g className={comp('wr')}><path d="M858 250 L836 261 L836 293 L858 304 Z" /><text className="pin" x="844" y="268">0</text><text className="pin" x="844" y="294">1</text></g>
      <g className={comp('dmem')}><rect x="930" y="73" width="100" height="191" rx="3" /><text className="pin" x="937" y="98">Addr</text><text className="pin" x="937" y="182">Data</text>
        <text className="nm" x="990" y="212" textAnchor="middle">Data</text><text className="nm" x="990" y="229" textAnchor="middle">Memory</text>
        <text className="pin" x="950" y="256" textAnchor="middle">R̅/W</text><text className="pin" x="1010" y="256" textAnchor="middle">CS</text></g>
      {cap(112, 262, '4')}{cap(100, 181, 'imm32')}{cap(100, 146, 'alu_res')}{cap(322, 364, 'instr', 'middle')}{cap(174, 341, 'PC', 'middle')}
      {cap(288, 392, 'rs1')}{cap(288, 416, 'rs2')}{cap(288, 440, 'rd')}{cap(288, 463, x?.t === 'J' ? 'imm20' : 'imm12')}
      {cap(419, 51, R(usesRs1, x?.d.rs1, 'rs1'))}{cap(419, 79, R(usesRs2, x?.d.rs2, 'rs2'))}{cap(419, 109, R(wr, x?.d.rd, 'rd'))}
      {cap(556, 220, x?.t === 'J' ? 'imm20' : 'imm12', 'end')}{cap(655, 229, 'imm32')}{cap(888, 110, 'alu_res')}
      {CTAGS.map(([k, , , d]) => <path key={k} d={d} stroke="var(--off)" strokeWidth="1.4" fill="none" />)}
      {x && TAGS.filter(t => t.w.some(id => S[id] !== 'off')).map(t => {
        const txt = t.t(x), w = txt.length * 7.3 + 10;
        return <g key={t.w[0]} className="tag" style={{ color: `var(--${t.s})` }}><rect x={t.x - w / 2} y={t.y - 13} width={w} height="18" rx="4" /><text x={t.x} y={t.y} textAnchor="middle">{txt}</text></g>;
      })}
      {CTAGS.map(([k, tx, ty]) => <text key={k} className="ctag" x={tx} y={ty} textAnchor="middle">{k}{sh ? ` ${sigVal(k, x.cs)}` : ''}</text>)}
      {Object.keys(x?.cs ?? {}).map((k, i) => <text key={k} className="ctag" x="456" y={333 + i * 18.5}>{sh ? `${k} = ${sigVal(k, x.cs)}` : k}</text>)}
    </svg>
  );
}
