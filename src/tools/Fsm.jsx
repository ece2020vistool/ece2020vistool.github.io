import { Fragment, useMemo, useState } from 'react';
import { covers, termPlain } from '../lib/logic.js';
import { MACHINES, equations, nextMark, output, parseSeq, stateBits, stateVar, toBits, transitionRows } from '../lib/fsm.js';
import { Bar, Seg, ShareButton, useIncoming, useStepper, useUrlSync } from '../components/Stepper.jsx';
import { Sop, VarName } from '../components/Term.jsx';

const fresh = key => ({ key, s: 0, in: MACHINES[key].ins.map(() => 0), hist: [], qi: 0, flash: false, seq: MACHINES[key].seq });
const seqOf = s => { try { return parseSeq(MACHINES[s.key], s.seq); } catch { return []; } };
const clock = s => {
  const F = MACHINES[s.key];
  return { ...s, hist: [...s.hist, { s: s.s, in: s.in, o: output(F, s.s, s.in), qi: s.qi }], s: F.nx(s.s, s.in), flash: true };
};
const reset = s => ({ ...s, s: 0, hist: [], qi: 0, flash: false });

const ops = {
  next(s, play) {
    const seq = seqOf(s);
    if (play && seq.length) { if (s.qi >= seq.length) return null; s = { ...s, in: seq[s.qi].slice(), qi: s.qi + 1 }; }
    else if (play && s.hist.length >= 200) return null;
    return clock(s);
  },
  prev(s) {
    const r = s.hist[s.hist.length - 1];
    return r ? { ...s, hist: s.hist.slice(0, -1), s: r.s, in: r.in, qi: r.qi, flash: false } : null;
  },
  first: reset,
  last(s) {
    const seq = seqOf(s);
    while (s.qi < seq.length) s = clock({ ...s, in: seq[s.qi].slice(), qi: s.qi + 1 });
    return s;
  },
  beforePlay: s => (seqOf(s).length && s.qi >= seqOf(s).length ? reset(s) : null),
};

function Diagram({ F, fs }) {
  const rows = useMemo(() => transitionRows(F), [F]);
  const ni = F.ins.length, R = 40;
  const cx = F.st.reduce((a, s) => a + s.x, 0) / F.st.length, cy = F.st.reduce((a, s) => a + s.y, 0) / F.st.length;
  const pairs = new Map();
  rows.forEach(r => {
    const k = r.s + '>' + r.t;
    if (!pairs.has(k)) pairs.set(k, { s: r.s, t: r.t, l: [] });
    const cond = r.cube.m === (1 << ni) - 1 ? '' : termPlain(r.cube, F.ins);
    pairs.get(k).l.push(F.type === 'Mealy' ? `${cond || '–'}/${r.o}` : cond);
  });
  const nxt = F.nx(fs.s, fs.in), last = fs.hist.length ? fs.hist[fs.hist.length - 1].s : null;
  const edges = [...pairs.values()].map(p => {
    const A = F.st[p.s], B = F.st[p.t], lab = p.l.filter(Boolean).join(', ');
    const cls = `edge${p.s === fs.s && p.t === nxt ? ' nx' : ''}${last === p.s && p.t === fs.s ? ' last' : ''}`;
    let d, ah, lx, ly;
    if (p.s === p.t) {
      let ang = Math.atan2(A.y - cy, A.x - cx);
      if (!isFinite(ang) || (A.x === cx && A.y === cy)) ang = -Math.PI / 2;
      const a1 = ang - 0.45, a2 = ang + 0.45;
      const p1 = [A.x + R * Math.cos(a1), A.y + R * Math.sin(a1)], p2 = [A.x + R * Math.cos(a2), A.y + R * Math.sin(a2)];
      const o = [A.x + (R + 62) * Math.cos(ang), A.y + (R + 62) * Math.sin(ang)];
      const c1 = [o[0] + 30 * Math.cos(ang - Math.PI / 2), o[1] + 30 * Math.sin(ang - Math.PI / 2)];
      const c2 = [o[0] + 30 * Math.cos(ang + Math.PI / 2), o[1] + 30 * Math.sin(ang + Math.PI / 2)];
      d = `M${p1} C${c1} ${c2} ${p2}`;
      ah = { x: p2[0], y: p2[1], dx: p2[0] - c2[0], dy: p2[1] - c2[1] };
      lx = o[0] + 14 * Math.cos(ang); ly = o[1] + 14 * Math.sin(ang) + 5;
    } else {
      const rev = pairs.has(p.t + '>' + p.s), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, off = rev ? 34 : 0;
      const C = [(A.x + B.x) / 2 + nx * off, (A.y + B.y) / 2 + ny * off];
      const u = (P, Q) => { const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]); return [(Q[0] - P[0]) / l, (Q[1] - P[1]) / l]; };
      const ua = u([A.x, A.y], C), ub = u([B.x, B.y], C);
      const P0 = [A.x + ua[0] * R, A.y + ua[1] * R], P2 = [B.x + ub[0] * (R + 1), B.y + ub[1] * (R + 1)];
      d = `M${P0} Q${C} ${P2}`;
      ah = { x: P2[0], y: P2[1], dx: P2[0] - C[0], dy: P2[1] - C[1] };
      const t = off ? 0.5 : 0.32, q = (1 - t) * (1 - t), r2 = 2 * t * (1 - t), t2 = t * t;
      const mx = q * P0[0] + r2 * C[0] + t2 * P2[0], my = q * P0[1] + r2 * C[1] + t2 * P2[1];
      lx = mx + nx * (off ? 16 : 14); ly = my + ny * (off ? 16 : 14) + 5;
    }
    const l = Math.hypot(ah.dx, ah.dy) || 1, ux = ah.dx / l, uy = ah.dy / l;
    return (
      <g key={p.s + '>' + p.t} className={cls}>
        <path d={d} />
        <polygon points={`${ah.x},${ah.y} ${ah.x - ux * 11 - uy * 5.5},${ah.y - uy * 11 + ux * 5.5} ${ah.x - ux * 11 + uy * 5.5},${ah.y - uy * 11 - ux * 5.5}`} />
        {lab && <text x={lx} y={ly} textAnchor="middle">{lab}</text>}
      </g>
    );
  });
  const S0 = F.st[0];
  return (
    <svg viewBox="0 0 460 400" role="img" aria-label={`State transition diagram of the ${F.name}`}>
      {edges}
      <g className="edge">
        <path d={`M${S0.x} ${S0.y - R - 34} L${S0.x} ${S0.y - R - 2}`} />
        <polygon points={`${S0.x},${S0.y - R} ${S0.x - 5.5},${S0.y - R - 11} ${S0.x + 5.5},${S0.y - R - 11}`} />
        <text x={S0.x + 8} y={S0.y - R - 22}>Reset</text>
      </g>
      {F.st.map((st, i) => {
        const o = F.type === 'Moore' ? (F.short ? F.short(st.o) : F.outs.map((n, j) => `${n}=${st.o[j]}`).join(' ')) : '';
        return (
          <g key={i} className={'snode' + (i === fs.s ? ' cur' : '')}>
            <circle cx={st.x} cy={st.y} r={R} />
            <text className="sn" x={st.x} y={st.y + (o ? 0 : 6)} textAnchor="middle">{st.n}</text>
            {o && <text className="so" x={st.x} y={st.y + 18} textAnchor="middle">{o}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Hardware({ F, fs }) {
  const k = stateBits(F), o = output(F, fs.s, fs.in), ns = F.nx(fs.s, fs.in), mealy = F.type === 'Mealy';
  const iv = F.ins.map((n, j) => `${n}=${fs.in[j]}`).join(' ') || '(none)';
  const tag = (x, y, t) => { const w = t.length * 7.3 + 10; return <g className="tag" style={{ color: 'var(--F)' }}><rect x={x - w / 2} y={y - 13} width={w} height="18" rx="4" /><text x={x} y={y} textAnchor="middle">{t}</text></g>; };
  const mono = { font: "500 13px 'Roboto Mono',monospace" };
  return (
    <svg className="hw" viewBox="0 0 780 190" role="img" aria-label="Block diagram: next-state logic feeds the state register, which feeds the output logic">
      <text className="s" x="8" y="54">inputs</text><text className="t" x="8" y="74" style={mono}>{iv}</text>
      <path className="bus" d="M100 80H128" /><polygon points="132,80 122,75 122,85" />
      <rect x="132" y="40" width="150" height="80" rx="8" /><text className="t" x="207" y="76" textAnchor="middle">Next-state logic</text><text className="s" x="207" y="96" textAnchor="middle">combinational</text>
      <path className="bus" d="M282 80H344" /><polygon points="348,80 338,75 338,85" />{tag(315, 70, stateVar(F) + nextMark(F) + '=' + toBits(ns, k).join(''))}
      <g key={fs.hist.length} className={'reg' + (fs.flash ? ' flash' : '')}><rect x="348" y="44" width="110" height="72" rx="6" /></g>
      <text className="t" x="403" y="76" textAnchor="middle">State register</text><text className="s" x="403" y="96" textAnchor="middle">{k} D flip-flop{k > 1 ? 's' : ''}</text>
      <path d="M392 116 L403 106 L414 116" fill="none" stroke="currentColor" strokeWidth="1.4" /><text className="s" x="403" y="136" textAnchor="middle">CLK ↑</text>
      <text className="s" x="403" y="36" textAnchor="middle">reset → S0</text>
      <path className="bus" d="M458 80H532" /><polygon points="536,80 526,75 526,85" />{tag(496, 70, stateVar(F) + '=' + toBits(fs.s, k).join('') + ' (' + F.st[fs.s].n + ')')}
      <path className="bus" d="M486 80V160H207V124" /><polygon points="207,120 202,130 212,130" />
      {mealy && <><path className="bus" d="M114 80V16H606V36" /><polygon points="606,40 601,30 611,30" /></>}
      <rect x="536" y="40" width="140" height="80" rx="8" /><text className="t" x="606" y="76" textAnchor="middle">Output logic</text>
      <text className="s" x="606" y="96" textAnchor="middle">{mealy ? 'uses state + inputs' : 'uses state only'}</text>
      <path className="bus" d="M676 80H700" /><polygon points="704,80 694,75 694,85" />
      <text className="t" x="708" y={80 - (F.outs.length - 1) * 9} style={mono}>
        {F.outs.map((n, j) => <tspan key={n} x="708" dy={j ? 18 : 0}>{n}={o[j]}</tspan>)}
      </text>
    </svg>
  );
}

function Timing({ F, fs }) {
  const H = fs.hist.slice(-14), base = fs.hist.length - H.length, cyc = [...H, { s: fs.s, in: fs.in, o: output(F, fs.s, fs.in), now: 1 }];
  const rows = [{ n: 'CLK', k: 'clk' }, ...F.ins.map((n, j) => ({ n, k: 'bit', f: c => c.in[j], col: 'var(--D)' })), { n: 'state', k: 'bus', f: c => F.st[c.s].n },
    ...(F.tsig ? F.tsig.map(t => ({ n: t.n, k: 'bus', f: c => t.f(c.o) })) : F.outs.map((n, j) => ({ n, k: 'bit', f: c => c.o[j], col: 'var(--W)' })))];
  const cw = 58, x0 = 64, rh = 36, W = x0 + cyc.length * cw + 12, Hh = rows.length * rh + 30;
  return (
    <svg className="tw" viewBox={`0 0 ${W} ${Hh}`} style={{ maxWidth: W * 1.3 }} role="img" aria-label={`Timing diagram of the last ${cyc.length} clock cycles`}>
      {cyc.map((c, i) => {
        const x = x0 + i * cw;
        return <Fragment key={'c' + i}>
          <text className="cn" x={x + cw / 2} y="14" textAnchor="middle">{c.now ? 'now' : 'c' + (base + i)}</text>
          <line x1={x} y1="20" x2={x} y2={Hh} stroke="var(--rule)" />
          {c.now && <rect x={x + 1} y="20" width={cw - 2} height={Hh - 22} fill="color-mix(in srgb,var(--gold) 12%,transparent)" stroke="var(--goldt)" strokeDasharray="4 3" />}
        </Fragment>;
      })}
      {rows.map((r, j) => {
        const y = 24 + j * rh, hi = y + 6, lo = y + 26;
        let body;
        if (r.k === 'clk') {
          let d = `M${x0} ${lo}`;
          cyc.forEach((_, i) => { const x = x0 + i * cw; d += ` L${x} ${lo} L${x} ${hi} L${x + cw / 2} ${hi} L${x + cw / 2} ${lo} L${x + cw} ${lo}`; });
          body = <path className="w" d={d} stroke="var(--mute)" />;
        } else if (r.k === 'bit') {
          let d = '';
          cyc.forEach((c, i) => { const x = x0 + i * cw, v = r.f(c) ? hi : lo; d += `${i ? ' L' : 'M'}${x} ${v} L${x + cw} ${v}`; });
          body = <path className="w" d={d} stroke={r.col} />;
        } else {
          body = cyc.map((c, i) => {
            const x = x0 + i * cw;
            return <Fragment key={i}>
              <polygon className="bx" points={`${x + 3},${y + 16} ${x + 9},${hi} ${x + cw - 9},${hi} ${x + cw - 3},${y + 16} ${x + cw - 9},${lo} ${x + 9},${lo}`} />
              <text className="bt" x={x + cw / 2} y={y + 20} textAnchor="middle">{r.f(c)}</text>
            </Fragment>;
          });
        }
        return <g key={r.n}><text className="lbl" x="4" y={y + 21}>{r.n}</text>{body}</g>;
      })}
    </svg>
  );
}

function Tables({ F, fs }) {
  const ni = F.ins.length, rows = useMemo(() => transitionRows(F), [F]), k = stateBits(F), mealy = F.type === 'Mealy';
  const ic = fs.in.reduce((a, b) => a * 2 + b, 0);
  const eq = useMemo(() => equations(F), [F]);
  return <>
    <div className="card"><h2>State transition table</h2>
      <div className="scroll"><table><tbody>
        <tr><th>Current</th>{F.ins.map(n => <th key={n}><VarName name={n} /></th>)}<th>Next</th>{mealy && F.outs.map(n => <th key={n}>{n}</th>)}</tr>
        {rows.map((r, idx) => (
          <tr key={idx} className={r.s === fs.s && covers(r.cube, ic) ? 'hl' : ''}>
            <td>{F.st[r.s].n}</td>
            {F.ins.map((_, j) => { const b = ni - 1 - j; return <td key={j} className="v">{(r.cube.m >> b) & 1 ? 'X' : (r.cube.v >> b) & 1}</td>; })}
            <td>{F.st[r.t].n}</td>
            {mealy && [...r.o].map((c, j) => <td key={j} className="v">{c}</td>)}
          </tr>
        ))}
      </tbody></table></div>
      {!mealy && <><h3>Output table</h3><table><tbody>
        <tr><th>State</th>{F.outs.map(n => <th key={n}><VarName name={n} /></th>)}<th></th></tr>
        {F.st.map((st, i) => <tr key={i} className={i === fs.s ? 'hl' : ''}><td>{st.n}</td>{st.o.map((b, j) => <td key={j} className="v">{b}</td>)}<td style={{ color: 'var(--mute)' }}>{st.d}</td></tr>)}
      </tbody></table></>}
    </div>
    <div className="card"><h2>Encoding and logic equations</h2>
      <p className="sub">Binary encoding: {F.st.map((s, i) => `${s.n} = ${toBits(i, k).join('')}`).join(', ')}{eq.unused ? ". Unused codes are treated as don't cares." : '.'}</p>
      {eq.next.map(e => <div key={'n' + e.bit} className="eq">{stateVar(F)}{nextMark(F)}<sub>{e.bit}</sub> = <Sop cover={e.cover} names={e.vars} /></div>)}
      {eq.outs.map(e => <div key={'o' + e.name} className="eq"><VarName name={e.name} /> = <Sop cover={e.cover} names={e.vars} /></div>)}
      <p className="note">Found with the same K-map minimizer as the K-Map tool, over {eq.vars.map((v, i) => <Fragment key={v}>{i > 0 && ', '}<VarName name={v} /></Fragment>)}.</p>
    </div>
  </>;
}

export default function Fsm({ active, incoming }) {
  const [fs, setFs] = useState(() => fresh('moore101'));
  const stepper = useStepper({ state: fs, setState: setFs, ops, active });
  const F = MACHINES[fs.key];
  let seq = [], seqErr = '';
  try { seq = parseSeq(F, fs.seq); } catch (e) { seqErr = e.message; }
  const L = seq.length;

  useUrlSync(active, 'fsm', { m: fs.key, seq: F.ins.length ? fs.seq.trim() || '-' : undefined });
  useIncoming(incoming, p => {
    const key = Object.hasOwn(MACHINES, p.get('m') ?? '') ? p.get('m') : 'moore101';
    stepper.stop();
    const seq = p.get('seq');
    setFs({ ...fresh(key), seq: seq === null ? MACHINES[key].seq : seq === '-' ? '' : seq });
  });

  const o = output(F, fs.s, fs.in), ns = F.nx(fs.s, fs.in), st = F.st[fs.s];
  return (
    <section className="route" hidden={!active}>
      <div className="tool">
        <h1>Finite state machines</h1>
        <p className="lede">{F.about}</p>
        <div className="opts">
          <div className="og"><span>Machine</span><Seg label="Machine" options={Object.entries(MACHINES).map(([k, m]) => [k, m.name])} value={fs.key}
            onChange={k => { stepper.stop(); setFs(fresh(k)); }} /></div>
          <div className="og"><span>Inputs (click to toggle)</span><div className="seg">
            {F.ins.length ? F.ins.map((n, j) => (
              <button key={n} className={'tog' + (fs.in[j] ? ' on' : '')} aria-pressed={!!fs.in[j]}
                onClick={() => setFs(s => ({ ...s, in: s.in.map((b, q) => (q === j ? b ^ 1 : b)), flash: false }))}>{n} = {fs.in[j]}</button>
            )) : <span className="note" style={{ margin: 0, alignSelf: 'center' }}>This machine has no inputs.</span>}
          </div></div>
          <label className="og"><span>Input sequence for Play</span>
            <input type="text" style={{ width: 220 }} value={fs.seq} disabled={!F.ins.length} onChange={e => setFs(s => ({ ...s, seq: e.target.value, qi: 0, flash: false }))} /></label>
          <div className="og share-og"><span>Share this machine</span><ShareButton /></div>
        </div>
        <p className="err">{seqErr}</p>
        <div className="main">
          <div className="card">
            <div className="fig" style={{ maxWidth: 560, margin: '0 auto' }}><Diagram F={F} fs={fs} /></div>
            <h3>Hardware: next-state logic, state register, output logic</h3>
            <div className="fig"><Hardware F={F} fs={fs} /></div>
            <h3>Timing diagram</h3>
            <div className="fig"><Timing F={F} fs={fs} /></div>
          </div>
          <aside className="side">
            <div className="card now">
              <h2 style={{ margin: 0 }}>Cycle {fs.hist.length}</h2>
              <div>State <b>{st.n}</b> ({toBits(fs.s, stateBits(F)).join('')}): {st.d}</div>
              <div>Inputs: {F.ins.length ? F.ins.map((n, j) => `${n} = ${fs.in[j]}`).join(', ') : 'none'}</div>
              <div>Outputs: {F.tsig ? F.tsig.map(t => `${t.n} ${t.f(o)}`).join(', ') : F.outs.map((n, j) => `${n} = ${o[j]}`).join(', ')}{F.type === 'Mealy' ? ' (from state and inputs)' : ''}</div>
              <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 8, background: 'color-mix(in srgb,var(--E) 12%,transparent)' }}>
                On the next rising clock edge: <b>{st.n} → {F.st[ns].n}</b> (dashed arrow).</div>
            </div>
            <Tables F={F} fs={fs} />
          </aside>
        </div>
      </div>
      <Bar stepper={stepper} labels={{ first: '⏮ Reset', prev: '◀ Undo clock', next: 'Clock ↑', last: 'Run sequence ⏭' }}
        can={{ prev: fs.hist.length > 0, next: true, last: L > 0 && fs.qi < L, play: true }}
        playLabel={L ? '▶ Play sequence' : '▶ Play'}
        status={`Cycle ${fs.hist.length} · ${st.n}${L ? ` · sequence ${fs.qi}/${L}` : ''}`} />
    </section>
  );
}
