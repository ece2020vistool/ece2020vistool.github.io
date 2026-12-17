import { useEffect, useMemo, useRef, useState } from 'react';
import { makeQuestion, newSeed, TOPICS } from './questions.js';
import { Seg, ShareButton, useIncoming, useUrlSync } from '../components/Stepper.jsx';
import { hashFor } from '../lib/share.js';

const STORE = 'ece2020-vistool-practice';
const loadStats = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
const blank = { tried: 0, right: 0, streak: 0, best: 0 };

function Blocks({ items }) {
  return items.map((b, i) => {
    if (b.code) return <pre key={i} className="qcode">{b.code}</pre>;
    if (b.table) return (
      <div key={i} className="scroll"><table className="qtab"><tbody>
        <tr>{b.table.head.map((h, j) => <th key={j}>{h}</th>)}</tr>
        {b.table.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} className="v">{c}</td>)}</tr>)}
      </tbody></table></div>);
    return <p key={i}>{b.p}</p>;
  });
}

export default function Practice({ active, incoming }) {
  const [topic, setTopic] = useState('mix');
  const [seed, setSeed] = useState(newSeed);
  const [ans, setAns] = useState({});
  const [result, setResult] = useState(null);
  const [shown, setShown] = useState(false);
  const [stats, setStats] = useState(loadStats);
  const counted = useRef(false);
  const q = useMemo(() => makeQuestion(topic, seed), [topic, seed]);
  const firstField = useRef(null);

  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(stats)); } catch { /* private mode */ } }, [stats]);
  useUrlSync(active, 'practice', { t: topic, q: seed.toString(36) });
  useIncoming(incoming, p => {
    const t = TOPICS.some(([k]) => k === p.get('t')) ? p.get('t') : 'mix';
    const s = parseInt(p.get('q') || '', 36);
    load(t, Number.isFinite(s) && s > 0 ? s : newSeed());
  });

  function load(t, s) { setTopic(t); setSeed(s); setAns({}); setResult(null); setShown(false); counted.current = false; }
  const next = () => { load(topic, newSeed()); setTimeout(() => firstField.current?.focus(), 0); };

  // Score each question once: on its first check, or when the answer is revealed first.
  const record = right => {
    if (counted.current) return;
    counted.current = true;
    setStats(st => {
      const k = q.topic, cur = { ...blank, ...st[k] };
      const streak = right ? cur.streak + 1 : 0;
      return { ...st, [k]: { tried: cur.tried + 1, right: cur.right + (right ? 1 : 0), streak, best: Math.max(cur.best, streak) } };
    });
  };
  const check = () => { const r = q.check(ans); setResult(r); record(r.ok); };
  const reveal = () => { setShown(true); record(false); };

  const totals = Object.values(stats).reduce((a, s) => ({ tried: a.tried + s.tried, right: a.right + s.right }), { tried: 0, right: 0 });
  const ts = { ...blank, ...stats[q.topic] };
  const topicName = Object.fromEntries(TOPICS)[q.topic];

  return (
    <section className="route" hidden={!active}>
      <div className="tool">
        <h1>Practice</h1>
        <p className="lede">Questions are generated fresh each time and checked with the same code that runs the visualizers. Try it on paper first, then check. Every question links to the tool that shows how it works.</p>
        <div className="opts">
          <div className="og"><span>Topic</span><Seg label="Topic" options={TOPICS} value={topic} onChange={t => load(t, newSeed())} /></div>
          <div className="og"><span>&nbsp;</span><button className="chip on" onClick={next}>New question ↻</button></div>
          <div className="og share-og"><span>Share this question</span><ShareButton /></div>
        </div>
        <div className="main">
          <div className="card qcard">
            <small className="qtopic">{topicName} · {q.title}</small>
            <Blocks items={q.prompt} />
            <form className="qform" onSubmit={e => { e.preventDefault(); check(); }}>
              {q.fields.map((f, i) => {
                const st = result ? (result.fields[f.id] === true ? ' good' : result.fields[f.id] === false ? ' wrong' : '') : '';
                return (
                  <label key={f.id} className={'og' + st}><span>{f.label}</span>
                    {f.type === 'select'
                      ? <select value={ans[f.id] ?? ''} onChange={e => setAns(a => ({ ...a, [f.id]: e.target.value }))} ref={i === 0 ? firstField : undefined}>
                        {f.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                      : <input type="text" value={ans[f.id] ?? ''} placeholder={f.placeholder} style={{ width: f.width }} autoComplete="off" spellCheck="false"
                        ref={i === 0 ? firstField : undefined} onChange={e => setAns(a => ({ ...a, [f.id]: e.target.value }))} />}
                  </label>
                );
              })}
              <div className="og"><span>&nbsp;</span><div className="seg">
                <button type="submit" className="pl">Check</button>
                <button type="button" onClick={reveal} disabled={shown}>Show answer</button>
              </div></div>
            </form>
            {result && <p className={'fb ' + (result.ok ? 'ok' : 'bad')} role="status">{result.ok ? '✓ ' : '✗ '}{result.msg}</p>}
            {(shown || result?.ok) && <div className="sol">
              <h3>Answer</h3>
              <Blocks items={q.solution} />
              <p><a href={hashFor(q.link.route, q.link.params)}>{q.link.text} →</a></p>
            </div>}
            {result?.ok && <p><button className="chip on" onClick={next}>Next question ↻</button></p>}
          </div>
          <aside className="side">
            <div className="card">
              <h2>Your progress</h2>
              <table><tbody>
                <tr><td>{topicName}: right first try</td><td className="v">{ts.right} / {ts.tried}</td></tr>
                <tr><td>Current streak</td><td className="v">{ts.streak}</td></tr>
                <tr><td>Best streak</td><td className="v">{ts.best}</td></tr>
                <tr><td>All topics</td><td className="v">{totals.right} / {totals.tried}</td></tr>
              </tbody></table>
              <p className="note">Only your first check on each question counts. Progress is stored in this browser only.</p>
              <button onClick={() => setStats({})} disabled={!totals.tried}>Reset progress</button>
            </div>
            <div className="card">
              <h2>Answer formats</h2>
              <ul className="tips">
                <li>Boolean: <code>A'B + CD'</code> (also <code>~A B</code> or <code>!A&amp;B</code>)</li>
                <li>Bits: all of them, e.g. <code>11011011</code></li>
                <li>Decimal: <code>-37</code></li>
                <li>Hex: <code>0x00628E33</code></li>
                <li>States: <code>S1 S2 S0</code></li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
