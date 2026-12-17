import { useMemo, useState } from 'react';
import { minimize, covers, cubeKey, literals, GROUP_COLORS as GC } from '../lib/logic.js';
import { Bar, Seg, ShareButton, useIncoming, useStepper, useUrlSync } from '../components/Stepper.jsx';
import { Term } from '../components/Term.jsx';

const LAYOUT = {
  2: { rows: [0, 1], cols: [0, 1], cb: 1, rv: 'A', cv: 'B' },
  3: { rows: [0, 1], cols: [0, 1, 3, 2], cb: 2, rv: 'A', cv: 'BC' },
  4: { rows: [0, 1, 3, 2], cols: [0, 1, 3, 2], cb: 2, rv: 'AB', cv: 'CD' },
};
const NAMES = ['A', 'B', 'C', 'D'];
const SYM = '01X';

const cache = new Map();
/** Minimize the map; v[m] is 0, 1 or 2 (don't care). Cached because step ops need it too. */
export function solveMap(n, v) {
  const key = n + ':' + v.join('');
  if (!cache.has(key)) {
    const ones = [], dcs = [];
    v.forEach((x, i) => { if (x === 1) ones.push(i); if (x === 2) dcs.push(i); });
    if (cache.size > 200) cache.clear();
    cache.set(key, { ones, dcs, ...minimize(n, ones, dcs) });
  }
  return cache.get(key);
}

function makeMap(n, ones, dcs = []) {
  const v = Array(1 << n).fill(0);
  ones.forEach(m => (v[m] = 1));
  dcs.forEach(m => (v[m] = 2));
  return { n, v, pos: solveMap(n, v).cover.length };
}

/** Parse "0, 2, 5" into unique minterms, or throw a readable error. */
export function parseList(s, n) {
  if (!s.trim()) return [];
  const t = s.split(/[\s,]+/).filter(Boolean);
  const bad = t.find(x => { const v = Number(x); return !Number.isInteger(v) || v < 0 || v >= 1 << n; });
  if (bad !== undefined) throw new Error(`"${bad}" isn't a minterm of a ${n}-variable map (use 0 to ${(1 << n) - 1}).`);
  return [...new Set(t.map(Number))];
}

/** Contiguous runs of positions on a wrap-around axis, for drawing groups that wrap. */
function runs(p, N) {
  if (p.length === N) return [[0, N - 1]];
  const s = new Set(p), out = [];
  p.forEach(a => {
    if (s.has((a - 1 + N) % N)) return;
    let b = a;
    while (s.has((b + 1) % N) && (b + 1) % N !== a) b = (b + 1) % N;
    if (b >= a) out.push([a, b]); else { out.push([a, N - 1]); out.push([0, b]); }
  });
  return out;
}

const INITIAL = makeMap(4, [0, 2, 5, 7, 8, 10, 13, 15]);

const ops = {
  next: s => { const G = solveMap(s.n, s.v).cover.length; return s.pos < G ? { ...s, pos: s.pos + 1 } : null; },
  prev: s => (s.pos > 0 ? { ...s, pos: s.pos - 1 } : null),
  first: s => ({ ...s, pos: 0 }),
  last: s => ({ ...s, pos: solveMap(s.n, s.v).cover.length }),
  beforePlay: s => (s.pos >= solveMap(s.n, s.v).cover.length ? { ...s, pos: 0 } : null),
};

function Why({ c, map, res }) {
  const { n, v } = map, names = NAMES.slice(0, n);
  const cells = [...res.ones, ...res.dcs].filter(x => covers(c, x)).sort((a, b) => a - b);
  const drop = names.filter((_, i) => (c.m >> (n - 1 - i)) & 1);
  const dcu = cells.filter(x => v[x] === 2);
  const ess = res.ess.has(cubeKey(c));
  const only = ess ? res.ones.find(x => covers(c, x) && res.primes.filter(p => covers(p, x)).length === 1) : null;
  return <>
    {cells.length === 1 ? 'Single cell' : 'Group of ' + cells.length}: {cells.map(x => 'm' + x).join(', ')}.{' '}
    {drop.length ? `${drop.join(' and ')} ${drop.length > 1 ? 'change' : 'changes'} inside the group, so ${drop.length > 1 ? 'they drop' : 'it drops'} out. ` : 'Nothing changes inside it, so every variable stays. '}
    {dcu.length > 0 && `Borrows don't care ${dcu.map(x => 'm' + x).join(', ')} to grow bigger. `}
    {ess && <><b>Essential</b>: the only group that covers m{only}.</>}
  </>;
}

function MapSvg({ map, res, focus, onCycle }) {
  const { n, v, pos } = map, L = LAYOUT[n], S = 66, X0 = 92, Y0 = 80, R = L.rows.length, C = L.cols.length, rb = n - L.cb;
  const bs = (x, k) => x.toString(2).padStart(k, '0');
  const W = X0 + C * S + 14, H = Y0 + R * S + 14;
  const rowBits = ((1 << rb) - 1) << L.cb, colBits = (1 << L.cb) - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: W * 1.25, margin: '0 auto' }} role="img" aria-label={`${n}-variable Karnaugh map`}>
      <line x1={X0 - 54} y1={Y0 - 54} x2={X0} y2={Y0} stroke="currentColor" strokeWidth="1.2" />
      <text className="kvar" x={X0 - 24} y={Y0 - 38}>{L.cv}</text>
      <text className="kvar" x={X0 - 32} y={Y0 - 8} textAnchor="end">{L.rv}</text>
      {L.cols.map((c, i) => <text key={'c' + i} className="kh" x={X0 + i * S + S / 2} y={Y0 - 12} textAnchor="middle">{bs(c, L.cb)}</text>)}
      {L.rows.map((r, j) => <text key={'r' + j} className="kh" x={X0 - 12} y={Y0 + j * S + S / 2 + 5} textAnchor="end">{bs(r, rb)}</text>)}
      {L.rows.map((r, j) => L.cols.map((c, i) => {
        const m = (r << L.cb) | c, x = X0 + i * S, y = Y0 + j * S, val = v[m];
        return (
          <g key={m} className="kc" tabIndex={0} role="button" aria-label={`minterm ${m} is ${SYM[val]}`}
            onClick={() => onCycle(m)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCycle(m); } }}>
            <rect x={x} y={y} width={S} height={S} />
            <text className="ki" x={x + 5} y={y + 14}>{m}</text>
            <text className={'kv' + (val === 0 ? ' z' : val === 2 ? ' x' : '')} x={x + S / 2} y={y + S / 2 + 9} textAnchor="middle">{SYM[val]}</text>
          </g>
        );
      }))}
      {res.cover.map((c, k) => {
        if (!(k < pos || k === focus)) return null;
        const rp = L.rows.map((_, j) => j).filter(j => (((L.rows[j] << L.cb) & ~c.m) & rowBits) === (c.v & rowBits));
        const cp = L.cols.map((_, i) => i).filter(i => ((L.cols[i] & ~c.m) & colBits) === (c.v & colBits));
        const ins = 6 + (k % 3) * 5, col = GC[k % 8];
        return runs(rp, R).flatMap(([r0, r1]) => runs(cp, C).map(([c0, c1]) => (
          <rect key={`g${k}-${r0}-${c0}`} className={'grp' + (k === focus ? ' foc' : '')} x={X0 + c0 * S + ins} y={Y0 + r0 * S + ins}
            width={(c1 - c0 + 1) * S - 2 * ins} height={(r1 - r0 + 1) * S - 2 * ins} rx="18" fill={col} stroke={col} />
        )));
      })}
    </svg>
  );
}

export default function KMap({ active, incoming }) {
  const [map, setMap] = useState(INITIAL);
  const [hl, setHl] = useState(null);
  const [err, setErr] = useState('');
  const [mText, setMText] = useState(() => INITIAL.v.flatMap((x, i) => (x === 1 ? [i] : [])).join(', '));
  const [dText, setDText] = useState('');
  const res = useMemo(() => solveMap(map.n, map.v), [map.n, map.v]);
  const { n, v, pos } = map, cover = res.cover, G = cover.length, names = NAMES.slice(0, n);
  const focus = hl ?? (pos > 0 && pos < G ? pos - 1 : -1);

  const stepper = useStepper({ state: map, setState: setMap, ops, active });
  useUrlSync(active, 'kmap', { n, m: res.ones.join(','), d: res.dcs.join(',') });
  useIncoming(incoming, p => {
    try {
      const nn = [2, 3, 4].includes(+p.get('n')) ? +p.get('n') : 4;
      const o = parseList(p.get('m') || '', nn), d = parseList(p.get('d') || '', nn).filter(x => !o.includes(x));
      setAll(nn, o, d);
    } catch (e) { setErr('That link has an invalid map: ' + e.message); }
  });

  // Every map change refreshes the list boxes and clears old errors, even if the map is unchanged.
  function commit(next) {
    const r = solveMap(next.n, next.v);
    stepper.stop();
    setMap(next);
    setMText(r.ones.join(', ')); setDText(r.dcs.join(', ')); setErr(''); setHl(null);
  }
  function setAll(nn, o, d) { commit(makeMap(nn, o, d)); }
  const cycle = m => { const nv = v.slice(); nv[m] = (nv[m] + 1) % 3; commit({ n, v: nv, pos: solveMap(n, nv).cover.length }); };
  const apply = () => {
    try {
      const o = parseList(mText, n), d = parseList(dText, n);
      if (o.some(x => d.includes(x))) throw new Error("A minterm cannot also be a don't care.");
      setAll(n, o, d);
    } catch (e) { setErr(e.message); }
  };
  const random = () => {
    const o = [], d = [];
    for (let m = 0; m < 1 << n; m++) { const r = Math.random(); if (r < 0.42) o.push(m); else if (r < 0.5) d.push(m); }
    setAll(n, o, d);
  };
  const changeN = nn => setAll(nn, nn === n ? res.ones : res.ones.filter(m => m < 1 << nn), nn === n ? res.dcs : res.dcs.filter(m => m < 1 << nn));
  const lits = literals(cover, n);
  const hover = { onMouseLeave: () => setHl(null) };

  return (
    <section className="route" hidden={!active}>
      <div className="tool">
        <h1>Karnaugh map simplifier</h1>
        <p className="lede">Click a cell (or a row of the truth table) to cycle it through 0, 1 and X (don't care). The map finds the fewest, largest groups and writes the minimal sum of products. Step through the groups with the bar below.</p>
        <div className="opts">
          <div className="og"><span>Variables</span><Seg label="Variables" options={[[2, '2'], [3, '3'], [4, '4']]} value={n} onChange={changeN} /></div>
          <label className="og"><span>Minterms Σm</span>
            <input type="text" value={mText} placeholder="e.g. 0, 2, 5" onChange={e => setMText(e.target.value)} onKeyDown={e => e.key === 'Enter' && apply()} /></label>
          <label className="og"><span>Don't cares d</span>
            <input type="text" value={dText} placeholder="none" onChange={e => setDText(e.target.value)} onKeyDown={e => e.key === 'Enter' && apply()} /></label>
          <div className="og"><span>Actions</span>
            <div className="seg"><button onClick={apply}>Apply lists</button><button onClick={() => setAll(n, [], [])}>Clear</button><button onClick={random}>Random</button></div></div>
          <div className="og share-og"><span>Share this map</span><ShareButton /></div>
        </div>
        <p className="err">{err}</p>
        <div className="main">
          <div className="card">
            <div className="fig"><MapSvg map={map} res={res} focus={focus} onCycle={cycle} /></div>
            <div className="expr" {...hover}>F = {G ? cover.map((c, k) => (
              <span key={k}>{k > 0 && ' + '}<span className={'t' + (k === focus ? ' foc' : '')} style={{ color: GC[k % 8], opacity: k < pos ? 1 : 0.3 }}
                onMouseOver={() => setHl(k)}><Term cube={c} names={names} /></span></span>)) : '0'}</div>
            <p className="sub">F = Σm({res.ones.join(', ')}){res.dcs.length ? ` + d(${res.dcs.join(', ')})` : ''} · {G} term{G === 1 ? '' : 's'}, {lits} literal{lits === 1 ? '' : 's'}</p>
            <ol className="steps" {...hover}>
              {G ? cover.map((c, k) => (
                <li key={cubeKey(c)} className={(k < pos ? '' : 'later') + (k === focus ? ' foc' : '')} onMouseOver={() => setHl(k)}>
                  <i style={{ background: GC[k % 8] }} />
                  <span><b style={{ color: GC[k % 8] }}><Term cube={c} names={names} /></b> — <Why c={c} map={map} res={res} /></span>
                </li>
              )) : <li><i style={{ background: 'var(--off)' }} /><span>No 1s in the map, so F = 0. Click cells to add 1s.</span></li>}
            </ol>
          </div>
          <aside className="side"><div className="card"><h2>Truth table</h2>
            <table className="tt"><tbody>
              <tr>{names.map(x => <th key={x}>{x}</th>)}<th>F</th><th>m</th></tr>
              {v.map((x, m) => {
                const g = focus >= 0 && covers(cover[focus], m);
                return (
                  <tr key={m} className={g ? 'g' : ''} style={{ '--gc': g ? GC[focus % 8] : 'transparent' }}>
                    {names.map((_, i) => <td key={i}>{(m >> (n - 1 - i)) & 1}</td>)}
                    <td><button className={'fv v' + x} aria-label={`F for minterm ${m}`} onClick={() => cycle(m)}>{SYM[x]}</button></td>
                    <td style={{ color: 'var(--mute)' }}>{m}</td>
                  </tr>
                );
              })}
            </tbody></table>
          </div></aside>
        </div>
      </div>
      <Bar stepper={stepper} labels={{ first: '⏮ No groups', prev: '◀ Back', next: 'Next group ▶', last: 'All groups ⏭' }}
        can={{ prev: pos > 0, next: pos < G, last: pos < G, play: G > 0 }}
        status={G ? (pos === G ? `All ${G} group${G > 1 ? 's' : ''} shown` : `Group ${pos} of ${G}`) : 'No groups'} />
    </section>
  );
}

