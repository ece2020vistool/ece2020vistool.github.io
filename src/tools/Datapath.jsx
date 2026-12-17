import { useEffect, useRef, useState } from 'react';
import { ABI, ALU_DECODER, ALU_NAME, ALU_SYM, DATA0, DECODER_ROWS, DEMOS, FIELDS, MAIN, MAIN_KEYS, MAIN_WIDTHS, PROGRAMS, SIG_TEXT, SIG_WIDTH, STAGES, TYPE_NAME,
  bin, disasm, fmt, hex8, isDone, paren as g } from '../lib/riscv.js';
import { b64decode, b64encode } from '../lib/share.js';
import { Bar, Seg, ShareButton, useIncoming, useStepper, useUrlSync } from '../components/Stepper.jsx';
import DatapathSvg, { usesMem, usesRs1, usesRs2, writesReg } from './DatapathSvg.jsx';
import { demo, exec, initial, ops, program } from './datapathModel.js';

const Code = ({ children }) => <code>{children}</code>;

/** What each of the five stages does for this instruction. */
function narrate(x) {
  const { v, c, d, t } = x, f = fmt;
  const F = <>Instruction memory reads address {f(v.PC)} and returns <Code>{hex8(v.Instr)}</Code>. The +4 adder makes PCPlus4 = {f(v.PCPlus4)}.</>;
  const r1 = `x${d.rs1} = ${f(v.RD1)}`, r2 = `x${d.rs2} = ${f(v.RD2)}`;
  const D = <>Opcode <Code>{bin(d.op, 7)}</Code> tells the control unit this is {TYPE_NAME[t]}. {{
    R: `Register file reads ${r1} and ${r2}.`,
    I: `Register file reads ${r1}; Extend sign-extends Instr[31:20] to ${f(v.ImmExt)}.`,
    L: `Register file reads the base ${r1}; Extend sign-extends the offset ${f(v.ImmExt)}.`,
    S: `Register file reads the base ${r1} and the data ${r2}; Extend joins Instr[31:25] and [11:7] into the offset ${f(v.ImmExt)}.`,
    B: `Register file reads ${r1} and ${r2}; Extend rebuilds the branch offset ${f(v.ImmExt)}.`,
    J: `jal reads no source registers (the register file's outputs go unused). Extend rebuilds the jump offset ${f(v.ImmExt)}.`,
  }[t]}</>;
  const op = `${f(v.SrcA)} ${ALU_SYM[c.ALUControl]} ${g(v.SrcB)} = ${f(v.ALUResult)}`;
  const E = {
    R: <>ALUSrc = 0 picks RD2. The ALU does {ALU_NAME[c.ALUControl]}: {op}.</>,
    I: <>ALUSrc = 1 picks ImmExt. The ALU does {ALU_NAME[c.ALUControl]}: {op}.</>,
    L: <>The ALU adds base + offset: {op}, the address.</>,
    S: <>The ALU adds base + offset: {op}, the address.</>,
    B: <>The ALU subtracts: {f(v.SrcA)} − {g(v.SrcB)} = {f(v.ALUResult)}, so Zero = {v.Zero} and the branch is <b>{v.Zero ? 'taken' : 'not taken'}</b>. The PCTarget adder computes {f(v.PC)} + {g(v.ImmExt)} = {f(v.PCTarget)}.</>,
    J: <>The ALU is not used. The PCTarget adder computes {f(v.PC)} + {g(v.ImmExt)} = {f(v.PCTarget)}.</>,
  }[t];
  const M = t === 'L' ? `Data memory reads address ${f(v.ALUResult)}: ReadData = ${f(v.ReadData)}.`
    : t === 'S' ? `MemWrite = 1, so data memory stores ${f(v.WriteData)} at address ${f(v.ALUResult)} on the clock edge.` : 'No memory access (MemWrite = 0).';
  const RS = ['ALUResult', 'ReadData', 'PCPlus4'];
  const W = <>{!c.RegWrite ? 'RegWrite = 0, so no register is written.' : d.rd === 0 ? 'RegWrite = 1, but rd is x0, which always stays 0.'
    : <>ResultSrc = {bin(c.ResultSrc, 2)} picks {RS[c.ResultSrc]}: <b>x{d.rd} ← {f(v.Result)}</b>.</>} PCSrc = {c.PCSrc} picks {c.PCSrc ? 'PCTarget' : 'PCPlus4'}, so the next PC is {f(v.PCNext)}.</>;
  return [F, D, E, M, W];
}

function rtl(x) {
  const { v, c, d, t } = x, f = fmt;
  return {
    R: [`rd ← rs1 ${ALU_SYM[c.ALUControl]} rs2;  PC ← PC + 4`, `x${d.rd} ← ${f(v.SrcA)} ${ALU_SYM[c.ALUControl]} ${g(v.SrcB)} = ${f(v.ALUResult)}`],
    I: [`rd ← rs1 ${ALU_SYM[c.ALUControl]} SignExt(imm);  PC ← PC + 4`, `x${d.rd} ← ${f(v.SrcA)} ${ALU_SYM[c.ALUControl]} ${g(v.ImmExt)} = ${f(v.ALUResult)}`],
    L: ['rd ← Mem[rs1 + SignExt(imm)];  PC ← PC + 4', `x${d.rd} ← Mem[${f(v.RD1)} + ${g(v.ImmExt)}] = Mem[${f(v.ALUResult)}] = ${f(v.ReadData)}`],
    S: ['Mem[rs1 + SignExt(imm)] ← rs2;  PC ← PC + 4', `Mem[${f(v.RD1)} + ${g(v.ImmExt)}] = Mem[${f(v.ALUResult)}] ← ${f(v.RD2)}`],
    B: ['if (rs1 == rs2) PC ← PC + SignExt(imm)  else PC ← PC + 4', `${f(v.RD1)} ${v.Zero ? '==' : '≠'} ${f(v.RD2)}, so PC ← ${f(v.PCNext)}`],
    J: ['rd ← PC + 4;  PC ← PC + SignExt(imm)', `x${d.rd} ← ${f(v.PCPlus4)};  PC ← ${f(v.PC)} + ${g(v.ImmExt)} = ${f(v.PCTarget)}`],
  }[t];
}

function presetOf(src) { return Object.keys(PROGRAMS).find(k => PROGRAMS[k].code === src); }

export default function Datapath({ active, incoming }) {
  const [s, setS] = useState(initial);
  const stepper = useStepper({ state: s, setState: setS, ops, active });
  const listRef = useRef(null);
  const stage = Math.max(0, s.stage), isDemo = s.mode === 'demo';
  const x = exec(s);

  useUrlSync(active, 'datapath', isDemo ? { i: s.demo }
    : presetOf(s.loadedSrc) ? { p: presetOf(s.loadedSrc) } : { code: b64encode(s.loadedSrc) });
  useIncoming(incoming, p => {
    stepper.stop();
    const i = p.get('i'), pr = p.get('p'), code = p.get('code');
    if (i && Object.hasOwn(DEMOS, i)) setS(o => demo(o, i));
    else if (pr && Object.hasOwn(PROGRAMS, pr)) setS(o => program(o, pr));
    else if (code) {
      let src = null;
      try { src = b64decode(code); } catch { /* reported below */ }
      if (src === null) setS(o => ({ ...program({ ...o, src: '' }, null), asmErr: "This link's program couldn't be read. Check that the whole link was copied." }));
      else setS(o => program({ ...o, src }, null));
    }
  });

  // Keep the current instruction visible in the machine-code listing.
  useEffect(() => {
    const box = listRef.current, row = box?.querySelector('tr.cur');
    if (box && row) box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight / 2);
  }, [s.st?.pc, s.mode, active]);

  const run = f => { stepper.stop(); setS(f); };
  const done = isDone(x, s.st || { pc: -1 });
  const stName = stage === 5 ? 'whole cycle' : STAGES[stage][1].toLowerCase();
  const status = !x ? (s.A ? 'Program ran off the end' : 'Assembly error') : x.err ? x.err
    : isDemo ? (stage === 4 ? `Stage 5 of 5 · ${stName} · done` : stage === 5 ? 'Whole cycle' : `Stage ${stage + 1} of 5 · ${stName}`)
      : `Cycle ${s.hist.length} · ${stName}${done && stage >= 4 ? ' · program finished' : ''}`;

  let detail = null;
  if (x) {
    const { d, c, v } = x, N = narrate(x), R = rtl(x), bits = bin(d.w, 32), fv = { rd: 'x' + d.rd, rs1: 'x' + d.rs1, rs2: 'x' + d.rs2 };
    detail = <>
      <div className="asm">{disasm(s.A, d.w, v.PC)}</div>
      <p className="sub">{TYPE_NAME[d.t]} · <code>{hex8(d.w)}</code> · address {fmt(v.PC)}</p>
      <div className="fbits">{FIELDS[{ L: 'I' }[d.t] || d.t].map(([nm, hi, lo, col]) => (
        <div key={nm} className="fld" style={{ '--n': hi - lo + 1, '--c': `var(--${col})` }}><b>{bits.slice(31 - hi, 32 - lo)}</b><span>{nm}</span>{fv[nm] && <em>{fv[nm]}</em>}</div>
      ))}</div>
      <h3>What it does</h3>
      <div className="rtl"><div>{R[0]}</div><div>{R[1]}</div></div>
      <h3>Stage details</h3>
      <ol className="sd">{STAGES.map(([k, n], i) => (
        <li key={k} className={stage === 5 || i < stage ? 'done' : i === stage ? 'cur' : ''} style={{ '--c': `var(--${k})` }}><b>{n}</b>{stage < 5 && i > stage ? '…' : N[i]}</li>
      ))}</ol>
    </>;
    detail = { side: detail, ctl: Object.keys(SIG_WIDTH).map(k => <tr key={k}><td>{k}</td><td className="v">{bin(c[k], SIG_WIDTH[k])}</td><td>{SIG_TEXT[k](c[k])}</td></tr>) };
  }

  const rd = new Set(), wr = x && writesReg(x) && x.d.rd && stage >= 4 ? x.d.rd : -1;
  if (x && stage >= 1) { if (usesRs1(x)) rd.add(x.d.rs1); if (usesRs2(x)) rd.add(x.d.rs2); }
  const mx = x && usesMem(x) && stage >= 3 ? x.v.ALUResult : null;
  let addrs = [];
  if (s.A) {
    const ad = new Set();
    for (let a = DATA0; a < Math.max(s.A.dataEnd, DATA0 + 24); a += 4) ad.add(a);
    for (const a of s.st.mem.keys()) ad.add(a);
    if (mx != null) ad.add(mx);
    addrs = [...ad].sort((a, b) => a - b).slice(0, 48);
  }
  const t = x && x.t;
  const ai = x && x.c.ALUOp != null ? (x.c.ALUOp < 2 ? x.c.ALUOp : { 0: x.c.ALUControl === 1 ? 3 : 2, 2: 4, 6: 5, 7: 6 }[x.d.f3]) : -1;

  return (
    <section className="route wide" hidden={!active}>
      <div className="tool">
        <h1>Single-cycle RISC-V datapath</h1>
        <p className="lede">The single-cycle processor from the textbook: lw, sw, R-type (add, sub, and, or, slt), I-type ALU (addi, andi, ori, slti), beq and jal. Coloured wires carry data for the current instruction, in the colour of the stage that uses them.</p>
        <div className="opts">
          <div className="og"><span>Mode</span><Seg label="Mode" options={[['demo', 'Single instruction'], ['prog', 'Program']]} value={s.mode}
            onChange={m => run(o => (m === 'demo' ? demo(o, o.demo) : program(o, o.src ? null : o.preset)))} /></div>
          {isDemo ? <div className="og"><span>Instruction</span><div className="chips seg">
            {Object.keys(DEMOS).map(k => <button key={k} className={'chip' + (k === s.demo ? ' on' : '')} aria-pressed={k === s.demo} onClick={() => run(o => demo(o, k))}>{k}</button>)}
          </div></div>
            : <div className="og"><span>Example program</span><div className="seg">
              {Object.entries(PROGRAMS).map(([k, p]) => <button key={k} className={k === s.preset && s.src === p.code ? 'on' : ''} onClick={() => run(o => program(o, k))}>{p.name}</button>)}
            </div></div>}
          <div className="og share-og"><span>Share this {isDemo ? 'instruction' : 'program'}</span><ShareButton /></div>
        </div>
        <div className="main">
          <div className="card">
            <div className="stg" role="group" aria-label="Stage to show">
              {STAGES.map(([k, n], i) => <button key={k} className={stage === i ? 'on' : ''} style={{ '--c': `var(--${k})` }} onClick={() => run(o => ({ ...o, stage: i }))}><i />{n}</button>)}
              <button className={stage === 5 ? 'on' : ''} onClick={() => run(o => ({ ...o, stage: 5 }))}><i />Whole cycle</button>
            </div>
            <div className="fig"><DatapathSvg x={x} stage={stage} /></div>
            <p className="setup">{isDemo && s.setup.length > 0 && <>Already run to set this up: {s.setup.map((t, i) => <span key={i}>{i > 0 && ', '}<code>{t}</code></span>)}.</>}</p>
            <div className="two">
              <div><h2>Registers</h2>
                <div className="regs">{s.A && s.st.regs.map((r, i) => (
                  <div key={i} className={`rg ${rd.has(i) ? 'rd' : ''} ${i === wr ? 'wr' : ''} ${s.lastW && s.lastW.r === i ? 'last' : ''} ${r === 0 && i !== wr ? 'z' : ''}`}>
                    <span>x{i} <s>{ABI[i]}</s></span><span>{i === wr ? fmt(r) + ' → ' + fmt(x.v.Result) : fmt(r)}</span>
                  </div>))}</div>
                <p className="note">Outlined: read this cycle. Filled: written at the clock edge. Gold edge: written last cycle.</p></div>
              <div><h2>Data memory</h2><div className="scroll"><table className="memt"><tbody>
                <tr><th>Address</th><th>Word</th></tr>
                {addrs.map(a => {
                  const cur = s.st.mem.get(a) ?? 0, w = mx === a && x.t === 'S';
                  return <tr key={a} className={(mx === a ? 'mr' : '') + (s.lastW && s.lastW.a === a ? ' hl' : '')}>
                    <td>{a}{s.A.drev[a] && <> <span style={{ color: 'var(--mute)', fontFamily: 'Roboto,sans-serif' }}>{s.A.drev[a]}</span></>}</td>
                    <td>{w ? fmt(cur) + ' → ' + fmt(x.v.WriteData) : fmt(cur)}</td></tr>;
                })}
              </tbody></table></div></div>
            </div>
          </div>
          <aside className="side">
            <div className="card">
              {detail ? detail.side : <><div className="asm">—</div><p className="sub">{s.A ? 'The PC has run past the last instruction. Press ⏮ to restart.' : 'Fix the program to begin.'}</p></>}
            </div>
            <div className="card"><h2>Control signals</h2><div className="scroll"><table><tbody>
              {detail && <><tr><th>Signal</th><th>Value</th><th>Meaning</th></tr>{detail.ctl}</>}
            </tbody></table></div></div>
          </aside>
        </div>
        {!isDemo && <div className="prog">
          <div className="card">
            <h2>Program</h2>
            <textarea spellCheck="false" aria-label="Assembly program" value={s.src} onChange={e => { const v = e.target.value; setS(o => ({ ...o, src: v })); }} />
            <div className="seg" style={{ marginTop: 10 }}><button className="chip on" onClick={() => run(o => program(o, null))}>Assemble and reset</button></div>
            <p className="err">{s.asmErr}</p>
            <p className="note">This datapath runs lw, sw, add, sub, and, or, slt, addi, andi, ori, slti, beq and jal. Pseudo-instructions: li (−2048…2047), la, mv, nop, j, beqz. Here la becomes a single addi because data sits at address 1024; a full assembler uses auipc + addi. Code starts at address 0; <code>.data</code> words start at 1024. End with <code>done: j done</code>.</p>
          </div>
          <div className="card"><h2>Machine code</h2><div className="listbox" ref={listRef}><table className="list"><tbody>
            {s.A && <><tr><th>Addr</th><th>Machine code</th><th>Instruction</th><th>Source</th></tr>
              {s.A.prog.map(it => <tr key={it.addr} className={it.addr === s.st.pc ? 'cur' : ''}>
                <td>{s.A.rev[it.addr] && <><span style={{ color: 'var(--goldt)' }}>{s.A.rev[it.addr]}:</span> </>}{it.addr}</td>
                <td>{hex8(it.word)}</td><td>{disasm(s.A, it.word, it.addr)}</td><td className="srcc">{it.src}</td></tr>)}</>}
          </tbody></table></div></div>
        </div>}
        <div className="card" style={{ marginTop: 20 }}>
          <h2>Main decoder</h2><div className="scroll"><table><tbody>
            <tr><th>Instruction</th><th>op</th>{MAIN_KEYS.map(k => <th key={k}>{k}</th>)}</tr>
            {DECODER_ROWS.map(([nm, k, op]) => <tr key={k} className={t === k ? 'hl' : ''}><td>{nm}</td><td className="v">{op}</td>{MAIN[k].map((v, i) => <td key={i} className="v">{bin(v, MAIN_WIDTHS[i])}</td>)}</tr>)}
          </tbody></table></div>
          <h3>ALU decoder</h3><div className="scroll"><table><tbody>
            <tr><th>ALUOp</th><th>funct3</th><th>{'{op5, funct7₅}'}</th><th>ALUControl</th><th>Used by</th></tr>
            {ALU_DECODER.map((r, i) => <tr key={i} className={i === ai ? 'hl' : ''}>{r.map((c, j) => <td key={j} className={j < 4 ? 'v' : ''}>{c}</td>)}</tr>)}
          </tbody></table></div>
        </div>
      </div>
      <Bar stepper={stepper} showLast={!isDemo} labels={{ first: '⏮ Restart', prev: '◀ Back', next: 'Next stage ▶', last: 'Next instruction ⏭' }}
        can={{ prev: (!!x && stage > 0) || s.hist.length > s.setup.length, next: !!x && !(stage === 4 && (isDemo || done)) && !(x && x.err && stage === 4), last: !!x && !isDemo && !done, play: !!x }}
        status={status} />
    </section>
  );
}
