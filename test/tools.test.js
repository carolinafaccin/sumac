import test from 'node:test';
import assert from 'node:assert/strict';
import { linearSystem, polynomialRoots, inequality, vertex } from '../public/js/solvers.js';
import { solve } from '../public/js/calculus.js';
import * as S from '../public/js/stats.js';
import { evalBase, formatBase } from '../public/js/basen.js';
import { Editor } from '../public/js/editor.js';
import { int, fromExact } from '../public/js/num.js';
import { exactRow } from '../public/js/format.js';
import { asFunction } from '../public/js/evaluate.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
const I = (l) => l.map(int);

test('linear systems', () => {
  const r = linearSystem([[2, 1, 5], [1, -3, 6]].map(I));
  assert.deepEqual(r.items.map((v) => exactRow(v.e)), [['3'], ['-', '1']]);
  assert.equal(linearSystem([[1, 1, 1], [2, 2, 2]].map(I)).none, 'infinite');
  assert.equal(linearSystem([[1, 1, 1], [2, 2, 3]].map(I)).none, 'none');
});
test('polynomials', () => {
  assert.deepEqual(polynomialRoots(I([1, -6, 11, -6])).map((r) => r.re.x), [3, 2, 1]);
  assert.deepEqual(polynomialRoots(I([1, -3, 3, -1])).map((r) => r.re.x), [1, 1, 1]);
  assert.deepEqual(polynomialRoots(I([1, 0, -2, 0, 1])).map((r) => r.re.x), [1, 1, -1, -1]);
  const g = polynomialRoots(I([1, -1, -1]))[0].re;
  assert.ok(g.e); near(g.x, 1.618033988749895);
  const c = polynomialRoots(I([1, 0, 0, -2]));
  near(c[0].re.x, Math.cbrt(2)); assert.ok(c[1].im && c[2].im);
  const q = polynomialRoots(I([1, 2, 5]));
  assert.deepEqual([q[0].re.x, q[0].im.x], [-1, 2]);
  assert.equal(vertex(I([1, -4, 1])).y.x, -3);
});
test('inequalities', () => {
  const ends = (c, op) => inequality(I(c), op).map((s) => [s.lo?.x ?? null, s.hi?.x ?? null]);
  assert.deepEqual(ends([1, 0, -1], '<'), [[-1, 1]]);
  assert.deepEqual(ends([1, 0, -1], '≥'), [[null, -1], [1, null]]);
  assert.deepEqual(ends([1, -2, 1], '≤'), [[1, 1]]);
  assert.deepEqual(ends([1, -2, 1], '>'), [[null, 1], [1, null]]);
  assert.deepEqual(ends([1, -2, 1], '≥'), [[null, null]]);
  assert.deepEqual(ends([1, 0, 1], '<'), []);
});
test('solver', () => {
  const f = asFunction(['x', { t: 'pow', a: [['3']] }, '-', 'x', '-', '2'], {});
  near(solve(f, 0), 1.5213797068045676);
  near(solve((x) => Math.cos(x) - x, 0), 0.7390851332151607);
  assert.throws(() => solve((x) => x * x + 1, 0));
});
test('statistics', () => {
  const data = [1, 2, 3, 4, 5].map((x) => ({ x, y: 2 * x + 1, f: 1 }));
  const s = Object.fromEntries(S.summary(data, false).map(([k, , v]) => [k, v]));
  assert.equal(s['x̄'], 3); near(s.sx, Math.sqrt(2.5)); assert.equal(s.Med, 3); assert.equal(s['Q₁'], 1.5); assert.equal(s['Q₃'], 4.5);
  const r = S.regression(data, 'linear');
  near(r.params[0][1], 1); near(r.params[1][1], 2); near(r.predict(10), 21); near(r.inverse(21)[0], 10);
  const q = S.regression(data.map((d) => ({ ...d, y: d.x ** 2 - 3 * d.x + 2 })), 'quadratic');
  near(q.params[0][1], 2); near(q.params[1][1], -3); near(q.params[2][1], 1);
  const e = S.regression(data.map((d) => ({ ...d, y: 3 * 2 ** d.x })), 'abexp');
  near(e.params[0][1], 3); near(e.params[1][1], 2);
});
test('distributions', () => {
  near(S.normalPdf(0, 0, 1), 0.3989422804014327);
  near(S.normalCdf(-1.96, 1.96, 0, 1), 0.9500042097035593, 1e-12);
  near(S.normalInv(0.975, 0, 1), 1.959963984540054);
  near(S.binomialPdf(3, 10, 0.5), 0.1171875);
  near(S.binomialCdf(3, 10, 0.5), 0.171875);
  near(S.poissonPdf(2, 3), 0.22404180765538775);
  near(S.poissonCdf(2, 3), 0.42319008112684353);
});
test('number bases', () => {
  assert.equal(evalBase(['hF', 'hF', '+', '1'], 'hex'), 256n);
  assert.equal(evalBase([...'1100', 'and', ...'1010'], 'bin'), 8n);
  assert.equal(formatBase(evalBase(['Not(', '0', ')'], 'dec'), 'hex'), 'FFFFFFFF');
  assert.equal(formatBase(-1n, 'bin').length, 32);
  assert.throws(() => evalBase(['2'], 'bin'));
  assert.throws(() => evalBase([...'2147483647', '+', '1'], 'dec'));
});
test('editing', () => {
  const e = new Editor();
  e.insert('2'); e.insert('+'); e.insert('1'); e.template('frac'); e.insert('3');
  assert.deepEqual(e.row, ['2', '+', { t: 'frac', a: [['1'], ['3']] }]);
  e.right(); e.insert('+');
  assert.equal(e.row.length, 4);
  e.backspace(); e.backspace(); // the caret steps into the denominator
  assert.deepEqual(e.caret.path, [[2, 1]]);
  assert.ok(e.vertical(-1)); assert.deepEqual(e.caret.path, [[2, 0]]);
  e.caret.i = 0; e.backspace(); // unwraps the fraction
  assert.deepEqual(e.row, ['2', '+', '1', '3']);
  e.set([]); e.template('integ');
  assert.deepEqual(e.caret, { path: [[0, 0]], i: 0 });
  e.backspace();
  assert.ok(e.empty);
});
