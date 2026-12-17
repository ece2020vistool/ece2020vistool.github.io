import { Fragment } from 'react';
import { termLiterals } from '../lib/logic.js';

/** "TA" → T<sub>A</sub>, "S1" → S<sub>1</sub>; single letters stay as they are. */
export function VarName({ name }) {
  const m = name.match(/^([A-Z])([A-Z0-9]+)$/);
  return m ? <>{m[1]}<sub>{m[2]}</sub></> : name;
}

/** One product term with overlines for complemented variables. */
export function Term({ cube, names }) {
  const lits = termLiterals(cube, names);
  if (!lits.length) return '1';
  const sep = names.some(n => n.length > 1) ? ' ' : '';
  return lits.map((l, i) => (
    <Fragment key={i}>
      {i > 0 && sep}
      {l.neg ? <span className="ov"><VarName name={l.name} /></span> : <VarName name={l.name} />}
    </Fragment>
  ));
}

/** Sum of products, or 0 when the cover is empty. */
export function Sop({ cover, names }) {
  if (!cover.length) return '0';
  return cover.map((c, k) => <Fragment key={k}>{k > 0 && ' + '}<Term cube={c} names={names} /></Fragment>);
}
