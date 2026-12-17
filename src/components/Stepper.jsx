import { useCallback, useEffect, useRef, useState } from 'react';
import { writeHash } from '../lib/share.js';

const SPEED = [1700, 1200, 850, 550, 300];

/**
 * Step / play controller shared by every tool.
 * ops: pure functions of the tool state that return the next state, or null when they
 * cannot act: next(s, playing), prev(s), first(s), last(s), beforePlay(s).
 */
export function useStepper({ state, setState, ops, active }) {
  const ref = useRef(state);
  ref.current = state;
  const opsRef = useRef(ops);
  opsRef.current = ops;
  const timer = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = null;
    setPlaying(false);
  }, []);

  const apply = useCallback(s => { ref.current = s; setState(s); }, [setState]);

  const act = useCallback(name => {
    stop();
    const n = opsRef.current[name]?.(ref.current, false);
    if (n) apply(n);
  }, [stop, apply]);

  const toggle = useCallback(() => {
    if (timer.current) { stop(); return; }
    const b = opsRef.current.beforePlay?.(ref.current);
    if (b) apply(b);
    setPlaying(true);
    const tick = () => {
      const n = opsRef.current.next(ref.current, true);
      if (!n) { stop(); return; }
      apply(n);
      timer.current = setTimeout(tick, SPEED[speedRef.current - 1]);
    };
    timer.current = setTimeout(tick, 250);
  }, [stop, apply]);

  // Leaving the page stops playback; unmounting clears the timer.
  useEffect(() => { if (!active) stop(); }, [active, stop]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // ← and → step on the active tool, except while typing.
  useEffect(() => {
    if (!active) return;
    const onKey = e => {
      if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowRight') { act('next'); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { act('prev'); e.preventDefault(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [active, act]);

  return { playing, toggle, act, stop, speed, setSpeed };
}

/** Keeps the address bar in sync with a tool's setup while that tool is open. */
export function useUrlSync(active, route, params) {
  const key = JSON.stringify(params);
  // Debounced: browsers throttle very frequent history updates.
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => writeHash(route, JSON.parse(key)), 150);
    return () => clearTimeout(t);
  }, [active, route, key]);
}

/** Applies parameters from a link once each time a new link is opened. */
export function useIncoming(incoming, apply) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useEffect(() => { if (incoming?.params) applyRef.current(incoming.params); }, [incoming]);
}

function BarButton({ name, label, disabled, onAct }) {
  const text = label.replace(/[^A-Za-z ]/g, '').trim();
  const [before, after] = label.split(text);
  return (
    <button aria-label={text} disabled={disabled} onClick={() => onAct(name)}>
      {before}<span className="bl">{text}</span>{after}
    </button>
  );
}

/** Sticky bottom bar: ⏮ ◀ Play ▶ ⏭, speed and a status line. */
export function Bar({ stepper, labels, can, status, playLabel, hidden, showLast = true }) {
  const { playing, toggle, act, speed, setSpeed } = stepper;
  return (
    <div className="bar" hidden={hidden}>
      <div className="bi">
        <BarButton name="first" label={labels.first} disabled={!can.prev} onAct={act} />
        <BarButton name="prev" label={labels.prev} disabled={!can.prev} onAct={act} />
        <button className={'pl' + (playing ? ' on' : '')} disabled={!playing && !can.play} onClick={toggle}>
          {playing ? '❚❚ Pause' : playLabel || '▶ Play'}
        </button>
        <BarButton name="next" label={labels.next} disabled={!can.next} onAct={act} />
        {showLast && labels.last && <BarButton name="last" label={labels.last} disabled={!can.last} onAct={act} />}
        <label className="spd">Speed{' '}
          <input type="range" min="1" max="5" value={speed} aria-label="Animation speed" onChange={e => setSpeed(+e.target.value)} />
        </label>
        <span className="bs" aria-live="polite">{status}</span>
      </div>
    </div>
  );
}

/** "Copy link" button: copies the current address, which always holds the tool's setup. */
export function ShareButton() {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); }
    catch { window.prompt('Copy this link:', location.href); }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return <button className="share" onClick={copy} aria-live="polite">{done ? '✓ Link copied' : '🔗 Copy link'}</button>;
}

/** Segmented control. */
export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}
