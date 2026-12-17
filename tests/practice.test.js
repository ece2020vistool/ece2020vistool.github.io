import { describe, expect, it } from 'vitest';
import { makeQuestion, TOPICS, sopText } from '../src/practice/questions.js';
import { minimize } from '../src/lib/logic.js';
import { b64decode } from '../src/lib/share.js';

// Solve a question with the answer it would reveal, so every generated question is checkable.
function solve(q) {
  const a = {};
  if (q.topic === 'kmap') a.f = q.solution[0].code.replace('F = ', '');
  else if (q.kind === 'toTwos') a.b = q.solution[0].code.split(' = ')[1];
  else if (q.kind === 'read') a.d = q.solution[0].code.split(' = ')[1].replace('−', '-');
  else if (q.kind === 'add') { a.s = q.solution[0].code.split('\n')[2].slice(2, 10); a.v = /differ/.test(q.solution[2].p) ? '1' : '0'; }
  else if (q.topic === 'fsm') a.t = q.solution[1].p.replace('Answer: ', '');
  else if (q.kind === 'control') q.solution[0].table.rows.forEach(([k, v]) => (a[k] = v.includes('x') ? 'x' : v));
  else if (q.kind === 'encode') a.h = q.solution[0].code;
  else if (q.kind === 'decode') a.i = q.solution[0].code;
  return a;
}

describe('practice questions', () => {
  it('are reproducible from the seed', () => {
    for (const [t] of TOPICS) expect(JSON.stringify(makeQuestion(t, 1234).prompt)).toBe(JSON.stringify(makeQuestion(t, 1234).prompt));
  });

  it('accept their own answers for 2,000 seeds', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const q = makeQuestion('mix', seed * 7919);
      const r = q.check(solve(q));
      if (!r.ok) throw new Error(`seed ${seed * 7919} (${q.topic}/${q.kind}): ${r.msg}`);
    }
  });

  it('reject wrong answers with a reason', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const q = makeQuestion('mix', seed);
      const bad = Object.fromEntries(q.fields.map(f => [f.id, f.type === 'select' ? f.options[1][0] : 'A']));
      const r = q.check(bad);
      if (r.ok) continue; // a random guess can occasionally be right (e.g. a 1-bit signal)
      expect(r.msg.length).toBeGreaterThan(5);
    }
  });

  it('K-map checker refuses non-minimal answers', () => {
    const q = makeQuestion('kmap', 99);
    const ones = q.link.params.m.split(',').map(Number);
    const canonical = ones.map(m => { const n = q.link.params.n; return [...Array(n)].map((_, i) => 'ABCD'[i] + ((m >> (n - 1 - i)) & 1 ? '' : "'")).join(''); }).join(' + ');
    const r = q.check({ f: canonical });
    const min = minimize(q.link.params.n, ones, q.link.params.d ? q.link.params.d.split(',').map(Number) : []).cover;
    if (min.length < ones.length) { expect(r.ok).toBe(false); expect(r.msg).toMatch(/isn't minimal/); }
    expect(sopText(min, ['A', 'B', 'C', 'D'].slice(0, q.link.params.n)).length).toBeGreaterThan(0);
  });

  it('datapath links carry a decodable program', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = makeQuestion('dp', seed);
      expect(b64decode(q.link.params.code)).toMatch(/^(add|sub|and|or|slt|addi|andi|ori|slti|lw|sw|beq|jal) /);
    }
  });
});
