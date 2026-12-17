import { Fragment, useEffect, useState } from 'react';
import { fmtN, MINUS as MIN, overline } from '../lib/logic.js';
import { bitString, readings, resize, rippleAdd, signed } from '../lib/numbers.js';
import { Bar, Seg, ShareButton, useIncoming, useStepper, useUrlSync } from '../components/Stepper.jsx';

const INIT = { view: 'rep', nr: { w: 8, x: 0xFA, f: 0, int: 'two', neg: null }, na: { w: 8, a: 100, b: 60, sub: false, pos: 8 } };

const withNa = (s, na) => ({ ...s, na: { ...s.na, ...na } });
const ops = {
  next: s => (s.view === 'add' && s.na.pos < s.na.w ? withNa(s, { pos: s.na.pos + 1 }) : null),
  prev: s => (s.view === 'add' && s.na.pos > 0 ? withNa(s, { pos: s.na.pos - 1 }) : null),
  first: s => withNa(s, { pos: 0 }),
  last: s => withNa(s, { pos: s.na.w }),
  beforePlay: s => (s.na.pos >= s.na.w ? withNa(s, { pos: 0 }) : null),
};

/** Parse a value typed into "Set a value" for the current width, fraction bits and reading. */
export function parseValue(text, { w, f, int }) {
  const s = text.trim().replace(/−/g, '-'), sc = 2 ** f;
  let m;
  if ((m = s.match(/^0b([01]+)$/i))) {
    if (m[1].length > w) throw new Error(`${m[1].length} bits won't fit in ${w}.`);
    return { x: parseInt(m[1], 2), int };
  }
  if ((m = s.match(/^0x([0-9a-f]+)$/i))) {
    const v = parseInt(m[1], 16);
    if (v >= 2 ** w) throw new Error(`${s} won't fit in ${w} bits.`);
    return { x: v, int };
  }
  const v = Number(s);
  if (s === '' || !isFinite(v)) throw new Error('Type a number like −6, 3.25, 0x1F or 0b1010.');
  const k = Math.round(v * sc);
  const warn = k !== v * sc ? `${s} isn't exact with ${f} fraction bits, so it was rounded to ${fmtN(k / sc)}.` : '';
  if (int === 'sm') {
    const lim = 2 ** (w - 1) - 1;
    if (Math.abs(k) > lim) throw new Error(`${s} doesn't fit in ${w}-bit sign/magnitude (${fmtN(-lim / sc)} to ${fmtN(lim / sc)}).`);
    return { x: (v < 0 || Object.is(v, -0) ? 2 ** (w - 1) : 0) | Math.abs(k), int, warn };
  }
  if (k < -(2 ** (w - 1)) || k > 2 ** w - 1) throw new Error(`${s} doesn't fit in ${w} bits (${fmtN(-(2 ** (w - 1)) / sc)} to ${fmtN((2 ** w - 1) / sc)}).`);
  let nint = int;
  if (v < 0 && int === 'u') nint = 'two';
  if (k > 2 ** (w - 1) - 1 && nint === 'two') nint = 'u';
  return { x: k < 0 ? k + 2 ** w : k, int: nint, warn };
}

/** Whole number for the adder inputs: −2^(w−1) … 2^w − 1, stored as a w-bit pattern. */
export function parseOperand(s, w) {
  const v = Number(String(s).trim().replace(/−/g, '-'));
  if (s === '' || !Number.isInteger(v) || v < -(2 ** (w - 1)) || v > 2 ** w - 1)
    throw new Error(`"${s}" must be a whole number from ${fmtN(-(2 ** (w - 1)))} to ${2 ** w - 1} for ${w} bits.`);
  return v < 0 ? v + 2 ** w : v;
}

const Pow = ({ e }) => <>2<sup>{e < 0 ? MIN + -e : e}</sup></>;
function Weight({ e, neg }) {
  const v = 2 ** e;
  const d = Number.isInteger(v) ? String(v) : String(v).length <= 8 ? String(v) : '';
  return <><b>{d ? (neg ? MIN : '') + d : ' '}</b>{neg ? MIN : ''}<Pow e={e} /></>;
}

function NumberLine({ x, w, f }) {
  const sc = 2 ** f, max = 2 ** w - 1, half = 2 ** (w - 1), X1 = 150, X2 = 620, P = v => X1 + (X2 - X1) * v;
  const pu = x / max, pt = (signed(x, w) + half) / max, lab = v => fmtN(v / sc);
  return <>
    <svg viewBox="0 0 660 132" role="img" aria-label="Where the pattern sits on the unsigned and two's complement number lines">
      <text x="0" y="40" className="st" style={{ fontFamily: 'Roboto,system-ui,sans-serif' }}>Unsigned</text>
      <text x="0" y="104" className="st" style={{ fontFamily: 'Roboto,system-ui,sans-serif' }}>Two's complement</text>
      <rect x={X1} y="30" width={(X2 - X1) * (half / max)} height="10" rx="3" fill="var(--F)" opacity=".75" />
      <rect x={P(half / max)} y="30" width={(X2 - X1) * (1 - half / max)} height="10" rx="3" fill="var(--W)" opacity=".75" />
      <rect x={X1} y="94" width={(X2 - X1) * (half / max)} height="10" rx="3" fill="var(--W)" opacity=".75" />
      <rect x={P(half / max)} y="94" width={(X2 - X1) * (1 - half / max)} height="10" rx="3" fill="var(--F)" opacity=".75" />
      <g className="st m" textAnchor="middle">
        <text x={X1} y="22">{lab(0)}</text><text x={P(half / max)} y="22">{lab(half)}</text><text x={X2} y="22">{lab(max)}</text>
        <text x={X1} y="124">{lab(-half)}</text><text x={P(half / max)} y="124">0</text><text x={X2} y="124">{lab(half - 1)}</text>
      </g>
      <line x1={P(pu)} y1="35" x2={P(pt)} y2="99" stroke="var(--goldt)" strokeWidth="2" strokeDasharray="5 4" />
      <circle cx={P(pu)} cy="35" r="9" fill="var(--gold)" stroke="var(--navy)" strokeWidth="2" />
      <circle cx={P(pt)} cy="99" r="9" fill="var(--gold)" stroke="var(--navy)" strokeWidth="2" />
    </svg>
    <p className="note" style={{ marginTop: 2 }}>Patterns with the top bit set (pink) are large unsigned numbers but negative two's complement numbers: the dashed line shows where this pattern lands on each.</p>
  </>;
}

function Representation({ nr, set }) {
  const { w, x, f, int, neg: nb } = nr, V = readings(x, w, f);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const upd = p => set({ ...nr, neg: null, ...p });
  const doSet = () => {
    setErr('');
    try { const r = parseValue(text, nr); upd({ x: r.x, int: r.int }); if (r.warn) setErr(r.warn); }
    catch (e) { setErr(e.message); }
  };
  const negate = () => { const m = 2 ** w - 1, a = x, i = (~a) & m, r = (i + 1) & m; set({ ...nr, neg: { a, i, r }, x: r, int: 'two' }); };

  const cells = [];
  for (let i = w - 1; i >= 0; i--) {
    const b = (x >> i) & 1, e = i - f, top = i === w - 1;
    cells.push(
      <div key={i} className={'bc' + (i % 4 === 3 && !top ? ' nib' : '') + (top && int !== 'u' ? ' msb' : '')}>
        <button className={'bit' + (b ? ' one' : '')} aria-label={`bit ${i} is ${b}`} onClick={() => upd({ x: x ^ (1 << i) })}>{b}</button>
        <span className="bw">{top && int === 'sm' ? <><b>sign</b>±</> : <Weight e={e} neg={top && int === 'two'} />}</span>
        <span className="bix">b{i}</span>
      </div>);
    if (f > 0 && i === f) cells.push(<div key="pt" className="pt" aria-label="binary point">.</div>);
  }
  const terms = [];
  for (let i = w - 1; i >= 0; i--) if ((x >> i) & 1) {
    if (int === 'sm' && i === w - 1) continue;
    let v = 2 ** (i - f);
    if (int === 'two' && i === w - 1) v = -v;
    terms.push(v);
  }
  const joined = terms.length ? terms.map((v, j) => (
    <Fragment key={j}>{j === 0 ? (v < 0 ? <span className="n">{fmtN(v)}</span> : fmtN(v)) : v < 0 ? <> <span className="n">{MIN} {fmtN(-v)}</span></> : ` + ${fmtN(v)}`}</Fragment>
  )) : '0';
  const val = int === 'u' ? V.u : int === 'two' ? V.t : V.sm;
  const bs = bitString(x, w), binp = f ? bs.slice(0, w - f) + '.' + bs.slice(w - f) : bs;
  const rows = [['Binary', binp, ''], ['Hexadecimal', '0x' + x.toString(16).toUpperCase().padStart(Math.ceil(w / 4), '0'), ''], ['Octal', f ? '–' : '0o' + x.toString(8), ''],
    ['Unsigned', fmtN(V.u), 'u'], ["Two's complement", fmtN(V.t), 'two'], ['Sign/magnitude', fmtN(V.sm), 'sm']];
  const sv = v => fmtN(signed(v, w) / 2 ** f);

  return (
    <div className="main">
      <div className="card">
        <div className="opts inline">
          <label className="og"><span>Set a value (−6, 3.25, 0x1F, 0b1010)</span>
            <input type="text" value={text} placeholder="−6" onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && doSet()} /></label>
          <div className="og"><span>&nbsp;</span><div className="seg">
            <button onClick={doSet}>Set</button><button onClick={negate}>Negate (invert + 1)</button>
            <button onClick={() => upd({ x: (~x) & (2 ** w - 1) })}>Invert</button><button onClick={() => upd({ x: 0 })}>Clear</button></div></div>
          <label className="og"><span>Fraction bits: <b>{f}</b></span>
            <input type="range" min="0" max={w - 1} value={f} onChange={e => upd({ f: +e.target.value, neg: nb })} className="frac" /></label>
        </div>
        <p className="err">{err}</p>
        <div className="scroll"><div className="bits">{cells}</div></div>
        <div className="sum">
          {int === 'sm' ? <>{(x >> (w - 1)) & 1 ? <span className="n">{MIN}</span> : '+'}({joined})</> : joined} = <span className="big">{fmtN(val)}</span>
        </div>
        <div className="fig" style={{ marginTop: 14 }}><NumberLine x={x} w={w} f={f} /></div>
        {nb && <div className="negbox"><h3 style={{ margin: '0 0 6px' }}>Negating in two's complement</h3>
          <div><span>Start</span><span>{bitString(nb.a, w)}</span><span>{sv(nb.a)}</span></div>
          <div><span>Invert every bit</span><span>{bitString(nb.i, w)}</span><span>{sv(nb.i)}</span></div>
          <div><span>Add 1</span><span>{bitString(nb.r, w)}</span><span><b>{sv(nb.r)}</b></span></div>
          {nb.a === 2 ** (w - 1) && <p className="note">{fmtN(-(2 ** (w - 1)) / 2 ** f)} has no positive partner in {w} bits, so negating it overflows back to itself.</p>}
        </div>}
      </div>
      <aside className="side"><div className="card"><h2>All readings</h2>
        <table><tbody>
          {rows.map(([k, v, id]) => <tr key={k} className={id === int ? 'hl' : ''}><td>{k}</td><td className="v">{v}</td></tr>)}
          <tr><td>Unsigned range</td><td className="v">0 … {fmtN((2 ** w - 1) / 2 ** f)}</td></tr>
          <tr><td>Two's range</td><td className="v">{fmtN(-(2 ** (w - 1)) / 2 ** f)} … {fmtN((2 ** (w - 1) - 1) / 2 ** f)}</td></tr>
          <tr><td>Sign/magnitude range</td><td className="v">±{fmtN((2 ** (w - 1) - 1) / 2 ** f)}</td></tr>
        </tbody></table>
        <p className="note">{f ? `With ${f} fraction bit${f > 1 ? 's' : ''}, every value is the integer pattern divided by 2^${f} = ${2 ** f}. Hex shows the raw pattern.`
          : "Sign/magnitude has two zeros (+0 and −0). Two's complement has one, and the same adder handles signed and unsigned numbers (subtract = invert B and carry in 1), which is why hardware uses it."}</p>
      </div></aside>
    </div>
  );
}

function AdderChain({ na, r }) {
  const { w, pos, sub } = na, cur = pos - 1, bw = 62, gap = 34, X0 = 100, W = X0 + w * (bw + gap) + 50;
  const els = [];
  for (let i = 0; i < w; i++) {
    const x = X0 + (w - 1 - i) * (bw + gap), c = r.cols[i], known = i < pos, ck = i <= pos;
    els.push(<g key={i}>
      <g className={'fa ' + (i === cur ? 'cur' : known ? 'done' : '')}>
        <rect x={x} y="62" width={bw} height="58" rx="8" />
        <text x={x + bw / 2} y="96" textAnchor="middle" className="st" style={{ font: '700 15px Roboto,system-ui,sans-serif' }}>FA{i}</text>
      </g>
      <path className={'wl' + (i === cur ? ' on' : '')} d={`M${x + 16} 30V62M${x + bw - 16} 30V62M${x + bw / 2} 120V150`} />
      <text className="st" x={x + 16} y="22" textAnchor="middle">a={c.ai}</text>
      <text className="st" x={x + bw - 16} y="22" textAnchor="middle">{sub ? overline('b') : 'b'}={c.bi}</text>
      <text className={'st' + (known ? '' : ' m')} x={x + bw / 2} y="170" textAnchor="middle">s{i}={known ? c.s : '?'}</text>
      <path className={'wl' + (i === cur || i - 1 === cur ? ' on' : '')} d={`M${x + bw + gap} 91H${x + bw}`} />
      <text className={'st' + (ck ? '' : ' m')} x={x + bw + gap / 2} y="84" textAnchor="middle">{ck ? c.ci : '?'}</text>
    </g>);
  }
  return (
    <svg viewBox={`0 0 ${W} 200`} style={{ minWidth: W * 0.8 }} role="img" aria-label={`Ripple-carry adder made of ${w} full adders`}>
      {els}
      <path className={'wl' + (cur === w - 1 ? ' on' : '')} d={`M${X0} 91H${X0 - 30}`} />
      <text className={'st' + (pos === w ? '' : ' m')} x={X0 - 34} y="96" textAnchor="end">Cout={pos === w ? r.cout : '?'}</text>
      <text className="st m" x={X0 + (w - 1) * (bw + gap) + bw + gap / 2} y="112" textAnchor="middle">Cin</text>
    </svg>
  );
}

function Addition({ na, set, stop }) {
  const { w, pos, sub } = na, r = rippleAdd(na.a, na.b, w, sub), cur = pos - 1;
  const [aText, setA] = useState(''), [bText, setB] = useState(''), [err, setErr] = useState('');
  useEffect(() => { setA(fmtN(signed(na.a, w)).replace(MIN, '-')); setB(fmtN(signed(na.b, w)).replace(MIN, '-')); }, [na.a, na.b, w]);
  const doSet = () => {
    try { const a = parseOperand(aText, w), b = parseOperand(bText, w); setErr(''); stop(); set({ ...na, a, b, pos: 0 }); }
    catch (e) { setErr(e.message); }
  };
  const flip = (k, i) => { stop(); set({ ...na, [k]: na[k] ^ (1 << i), pos: 0 }); };
  const order = [...Array(w).keys()].reverse();
  const cc = i => (i === cur ? 'cur' : '');
  const cell = (t, cls = '', key) => <span key={key} className={cls}>{t}</span>;
  const c = r.cols[cur];
  const ua = na.a, ub = na.b, ta = signed(na.a, w), tb = signed(na.b, w), op = sub ? MIN : '+';
  const trueU = sub ? ua - ub : ua + ub, trueS = sub ? ta - tb : ta + tb;

  return (
    <div className="main">
      <div className="card">
        <div className="opts inline" style={{ marginBottom: 10 }}>
          <label className="og"><span>A (decimal)</span><input type="text" value={aText} onChange={e => setA(e.target.value)} onKeyDown={e => e.key === 'Enter' && doSet()} /></label>
          <label className="og"><span>B (decimal)</span><input type="text" value={bText} onChange={e => setB(e.target.value)} onKeyDown={e => e.key === 'Enter' && doSet()} /></label>
          <div className="og"><span>&nbsp;</span><div className="seg"><button onClick={doSet}>Set A and B</button></div></div>
        </div>
        <p className="err">{err}</p>
        <div className="scroll"><div className="colv" style={{ gridTemplateColumns: `auto repeat(${w + 1},34px)` }}>
          {cell('carries', 'lab', 'cl')}{cell(pos === w ? r.cout : '', 'cy' + (cur === w - 1 ? ' cur' : ''), 'cc')}
          {order.map(i => cell(i <= pos ? r.cols[i].ci : '', 'cy ' + cc(i), 'c' + i))}
          {cell('A', 'lab', 'al')}{cell('', '', 'ae')}
          {order.map(i => <button key={'a' + i} className={cc(i)} aria-label={`A bit ${i}`} onClick={() => flip('a', i)}>{(na.a >> i) & 1}</button>)}
          {cell('B', 'lab', 'bl')}{cell(sub ? '−' : '+', '', 'bo')}
          {order.map(i => <button key={'b' + i} className={cc(i)} aria-label={`B bit ${i}`} onClick={() => flip('b', i)}>{(na.b >> i) & 1}</button>)}
          {sub && <>{cell('B inverted', 'lab', 'il')}{cell('+', '', 'io')}{order.map(i => cell(r.cols[i].bi, cc(i), 'i' + i))}</>}
          <span className="lab" style={{ height: 3 }} /><span className="ln" style={{ gridColumn: `span ${w + 1}` }} />
          {cell('sum', 'lab', 'sl')}{cell(pos === w ? r.cout : '', pos === w ? 'dim' : '', 'so')}
          {order.map(i => cell(i < pos ? r.cols[i].s : '', cc(i), 's' + i))}
        </div></div>
        <p style={{ fontSize: 17, margin: '4px 0 12px' }}>
          {pos === 0 ? <>Start at the least significant column. Carry in = {r.cin}{sub ? ': together with the inverted B, this +1 makes A + (−B).' : '.'} Press <b>Step</b>.</>
            : <>Column {cur}: a + b{sub ? '̅' : ''} + carry = {c.ai} + {c.bi} + {c.ci} = {c.ai + c.bi + c.ci} → sum bit <b>{c.s}</b>, carry out <b>{c.co}</b>.{pos === w ? ' All columns done.' : ''}</>}
        </p>
        <div className="fig"><AdderChain na={na} r={r} /></div>
      </div>
      <aside className="side"><div className="card res">
        <h2>Result</h2>
        {pos < w ? <p>Step through all {w} columns to see the result and overflow checks. {w - pos} column{w - pos > 1 ? 's' : ''} to go.</p> : <>
          <p className="mono" style={{ fontSize: 20 }}>{bitString(r.sum, w)}</p>
          <h3>As unsigned numbers</h3>
          <p>{ua} {op} {ub} → <b>{r.sum}</b><br />
            {sub ? (r.cout ? <><span className="ok">Correct.</span> Carry out = 1 means no borrow (A ≥ B).</>
              : <><span className="bad">Wrapped around.</span> Carry out = 0 means a borrow: A &lt; B, so {fmtN(trueU)} can't be shown as unsigned.</>)
              : (r.cout ? <><span className="bad">Overflow.</span> {trueU} needs {w + 1} bits; the carry out = 1 is the lost bit.</> : <><span className="ok">Correct.</span> Carry out = 0.</>)}</p>
          <h3>As two's complement numbers</h3>
          <p>{fmtN(ta)} {op} {fmtN(tb)} → <b>{fmtN(signed(r.sum, w))}</b><br />
            {r.overflow ? <><span className="bad">Overflow.</span> {fmtN(trueS)} is outside {fmtN(-(2 ** (w - 1)))} … {2 ** (w - 1) - 1}. Carry into the top column ({r.cols[w - 1].ci}) ≠ carry out ({r.cout}).</>
              : <><span className="ok">Correct.</span> Carry into the top column equals carry out ({r.cout}), so no overflow.</>}</p>
        </>}
      </div></aside>
    </div>
  );
}

export default function Numbers({ active, incoming }) {
  const [s, setS] = useState(INIT);
  const stepper = useStepper({ state: s, setState: setS, ops, active });
  const { view, nr, na } = s;
  const setNr = v => setS(p => ({ ...p, nr: v }));
  const setNa = v => setS(p => ({ ...p, na: v }));

  useUrlSync(active, 'numbers', view === 'rep'
    ? { v: 'rep', w: nr.w, x: nr.x.toString(16).toUpperCase(), f: nr.f || undefined, as: nr.int }
    : { v: 'add', w: na.w, a: signed(na.a, na.w), b: signed(na.b, na.w), op: na.sub ? 'sub' : 'add' });
  useIncoming(incoming, p => {
    stepper.stop();
    if (p.get('v') === 'add') {
      const w = [4, 8].includes(+p.get('w')) ? +p.get('w') : 8;
      try { setS(o => ({ ...o, view: 'add', na: { w, a: parseOperand(p.get('a') ?? '0', w), b: parseOperand(p.get('b') ?? '0', w), sub: p.get('op') === 'sub', pos: 0 } })); }
      catch { setS(o => ({ ...o, view: 'add' })); }
    } else {
      const w = [4, 8, 16].includes(+p.get('w')) ? +p.get('w') : 8;
      const x = parseInt(p.get('x') || '0', 16), f = Math.min(Math.max(0, +p.get('f') || 0), w - 1);
      const int = ['u', 'two', 'sm'].includes(p.get('as')) ? p.get('as') : 'two';
      setS(o => ({ ...o, view: 'rep', nr: { w, x: Number.isFinite(x) && x >= 0 && x < 2 ** w ? x : 0, f, int, neg: null } }));
    }
  });

  const changeW = w => {
    if (view === 'rep') setNr({ ...nr, x: resize(nr.x, nr.w, w, nr.int), w, f: Math.min(nr.f, w - 1), neg: null });
    else {
      const old = na.w, ext = v => (w > old && (v >> (old - 1)) & 1 ? v | ((2 ** w - 1) & ~(2 ** old - 1)) : v & (2 ** w - 1));
      stepper.stop();
      setNa({ ...na, a: ext(na.a), b: ext(na.b), w, pos: w });
    }
  };
  const add = view === 'add';

  return (
    <section className="route" hidden={!active}>
      <div className="tool">
        <h1>Number systems</h1>
        <p className="lede">One bit pattern, several meanings. Toggle bits to see the place values add up, then switch to Addition to watch a ripple-carry adder work column by column.</p>
        <div className="opts">
          <div className="og"><span>View</span><Seg label="View" options={[['rep', 'Representation'], ['add', 'Addition & subtraction']]} value={view}
            onChange={v => { stepper.stop(); setS(p => ({ ...p, view: v })); }} /></div>
          <div className="og"><span>Width</span><Seg label="Width" options={(add ? [4, 8] : [4, 8, 16]).map(x => [x, `${x} bits`])} value={add ? na.w : nr.w} onChange={changeW} /></div>
          {!add && <div className="og"><span>Read the bits as</span><Seg label="Read the bits as" options={[['u', 'Unsigned'], ['two', "Two's complement"], ['sm', 'Sign/magnitude']]}
            value={nr.int} onChange={v => setNr({ ...nr, int: v })} /></div>}
          {add && <div className="og"><span>Operation</span><Seg label="Operation" options={[[false, 'A + B'], [true, 'A − B']]} value={na.sub}
            onChange={v => { stepper.stop(); setNa({ ...na, sub: v, pos: 0 }); }} /></div>}
          <div className="og share-og"><span>Share this setup</span><ShareButton /></div>
        </div>
        {add ? <Addition na={na} set={setNa} stop={stepper.stop} /> : <Representation nr={nr} set={setNr} />}
      </div>
      <Bar stepper={stepper} hidden={!add} labels={{ first: '⏮ Restart', prev: '◀ Back', next: 'Next column ▶', last: 'Finish ⏭' }}
        can={{ prev: na.pos > 0, next: na.pos < na.w, last: na.pos < na.w, play: true }}
        status={na.pos === na.w ? 'All columns added' : `Column ${na.pos} of ${na.w}`} />
    </section>
  );
}
