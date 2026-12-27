import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../public/js/evaluate.js';
import { realRow, complexRow, forms, DEFAULTS } from '../public/js/format.js';
import { carg, cabs, vec, mat, int, CalcError } from '../public/js/num.js';
import { TOKENS } from '../public/js/tokens.js';

// Shorthand: "1+2sin(30)" plus JS objects for templates.
const ids = [...TOKENS.keys()].filter((t) => !t.startsWith('h') && !t.startsWith('u:') && !/^[a-zµ]$/.test(t.replace('si:', '')) || ['x', 'y', 'z', 'e', 'i'].includes(t)).sort((a, b) => b.length - a.length);
export const row = (...parts) => parts.flatMap((p) => {
  if (typeof p !== 'string') return [p];
  const out = [];
  for (let s = p; s;) { const t = ids.find((k) => s.startsWith(k)); if (!t) throw new Error(`no token at ${s}`); out.push(t); s = s.slice(t.length); }
  return out;
});
const T = (t, ...a) => ({ t, a: a.map((x) => (Array.isArray(x) ? x : row(x))) });
const text = (r) => r.map((n) => (typeof n === 'string' ? n : n.t === 'frac' ? `(${text(n.a[0])})/(${text(n.a[1])})`
  : n.t === 'sqrt' ? `√${text(n.a[0])}` : n.t === 'pow' ? `^${text(n.a[0])}` : n.t === 'e10' ? `E${text(n.a[0])}`
    : n.t === 'mixed' ? n.a.map(text).join('_') : `[${text(n.a[0])}]`)).join('');
const show = (v, s = {}) => { const o = { ...DEFAULTS, ...s }; return v.im ? text(complexRow(v, o, 'exact', carg, cabs)) : text(realRow(v.re, o)); };
const calc = (r, ctx, s) => show(evaluate(Array.isArray(r) ? r : row(r), ctx), s);
const close = (r, want, ctx, tol = 1e-10) => { const x = evaluate(Array.isArray(r) ? r : row(r), ctx).re.x; assert.ok(Math.abs(x - want) <= tol * Math.max(1, Math.abs(want)), `${x} is not ${want}`); };
const throws = (r, code, ctx) => assert.throws(() => evaluate(Array.isArray(r) ? r : row(r), ctx), (e) => e instanceof CalcError && e.code === code);

test('arithmetic and priority', () => {
  assert.equal(calc('1+2*3'), '7');
  assert.equal(calc('0.1+0.2'), '(3)/(10)');
  assert.equal(calc(row('-2', T('pow', '2'))), '-4');
  assert.equal(calc('6/2(1+2)'), '1');
  assert.equal(calc('(1+2)*(3+4'), '21');
  assert.equal(calc('5!'), '120');
  assert.equal(calc('10P3'), '720');
  assert.equal(calc('10C(n,r)3'), '120');
  assert.equal(calc('200*15%'), '30');
  assert.equal(calc(row('1/2', T('e10', '3'))), '(1)/(2000)');
  assert.equal(calc(row('2', T('pow', '10'))), '1024');
});
test('exact results', () => {
  assert.equal(calc([T('frac', '1', '3'), '+', T('frac', '1', '6')]), '(1)/(2)');
  assert.equal(calc([T('sqrt', '8')]), '2√2');
  assert.equal(calc([T('sqrt', '2'), '+', T('sqrt', '3')]), '√2+√3');
  assert.equal(calc([T('frac', '1', [...row('1+'), T('sqrt', '2')])]), '√2-1');
  assert.equal(calc('sin(60)'), '(√3)/(2)');
  assert.equal(calc('tan(15)'), '2-√3');
  assert.equal(calc('cos(π/4)', { angle: 'rad' }), '(√2)/(2)');
  assert.equal(calc('sin(π)', { angle: 'rad' }), '0');
  assert.equal(calc('asin(0.5)', { angle: 'rad' }), '(π)/(6)');
  assert.equal(calc('atan(-1)'), '-45');
  assert.equal(calc('acos(-1)'), '180');
  assert.equal(calc([T('logb', '2', '8')]), '3');
  assert.equal(calc('log(0.001)'), '-3');
  assert.equal(calc(['8', T('pow', [T('frac', '2', '3')])]), '4');
  assert.equal(calc([T('root', '3', '-27')]), '-3');
  assert.equal(calc(['0', '.', T('rec', '3')]), '(1)/(3)');
  assert.equal(calc([T('mixed', '1', '2', '3')], {}, { mixed: true }), '1_2_3');
});
test('decimals', () => {
  close('sin(1)', 0.0174524064372835);
  close('ln(2)', Math.LN2);
  assert.equal(calc('1/3', {}, { result: 'decimal' }), '0.3333333333');
  assert.equal(calc('2/3', {}, { number: 'fix', digits: 3 }), '0.667');
  assert.equal(calc('123456*1000000'), '1.23456E11');
  assert.equal(calc(row('1/', T('pow', '2')).slice(0, 2).concat(row('300')), {}, { result: 'decimal' }), '3.333333333E-3');
  assert.equal(calc('69!'), '1.711224524E98');
});
test('sexagesimal and units', () => {
  assert.equal(calc('2°30′+0°30′'), '3');
  assert.equal(calc('πrad'), '180');
  close(['1', '0', 'u:mi>'], 16.09344);
  close(['1', '0', '0', 'u:F<'], 212);
  close(['3', '6', 'u:kmh>'], 10);
  const f = forms(evaluate(row('2.505')), DEFAULTS, { carg, cabs });
  assert.equal(text(f.find((o) => o.id === 'dms').row), '2°30′18″');
});
test('result forms', () => {
  const get = (r, id) => text(forms(evaluate(row(r)), DEFAULTS, { carg, cabs }).find((o) => o.id === id).row);
  assert.equal(get('360', 'factors'), '2^3*3^2*5');
  assert.equal(get('1/7', 'recurring'), '0.[142857]');
  assert.equal(get('12345', 'eng'), '12.345E3');
  assert.equal(get('7/3', 'mixed'), '2_1_3');
});
test('calculus', () => {
  assert.equal(calc([T('integ', '0', '1', ['x', T('pow', '2')])]), '(1)/(3)');
  close([T('integ', '0', '1', [T('frac', '1', [T('sqrt', 'x')])])], 2, {}, 1e-8);
  close([T('integ', '1', 'e', [T('frac', '1', 'x')])], 1);
  assert.equal(calc([T('deriv', ['x', T('pow', '3')], '2')]), '12');
  close([T('deriv', 'sin(x)', 'π/3')], 0.5, { angle: 'rad' });
  assert.equal(calc([T('sum', '1', '100', 'x')]), '5050');
  assert.equal(calc([T('prod', '1', '5', 'x')]), '120');
});
test('number functions', () => {
  assert.equal(calc('GCD(28,35)'), '7');
  assert.equal(calc('LCM(9,15)'), '45');
  assert.equal(calc('Int(-3.5)'), '-3');
  assert.equal(calc('Intg(-3.5)'), '-4');
  const p = evaluate(row('17÷R5'));
  assert.deepEqual(p.items.map((i) => i.value.re.x), [3, 2]);
  const q = evaluate(row('Pol(1,1)'));
  assert.equal(show(q.items[0].value), '√2');
  assert.equal(show(q.items[1].value), '45');
});
test('complex numbers', () => {
  const c = { complex: true };
  assert.equal(calc('(1+i)*(1-i)', c), '2');
  assert.equal(calc('(1+i)/(1-i)', c), 'i');
  assert.equal(calc([T('sqrt', '-4')], c), '2i');
  assert.equal(calc('2∠60', c), '1+√3i');
  assert.equal(calc('Arg(1+i)', c), '45');
  assert.equal(calc([T('abs', '3+4i')], c), '5');
  assert.equal(calc('1+i', c, { polar: true }), '√2∠45');
});
test('matrices and vectors', () => {
  const m = (...r) => mat(r.map((l) => l.map(int)));
  const ctx = { mats: { MatA: m([1, 2], [3, 4]), MatB: m([0, 1], [1, 0]) }, vecs: { VctA: vec([1, 2, 3].map(int)), VctB: vec([4, 5, 6].map(int)) } };
  assert.equal(calc('det(MatA)', ctx), '-2');
  assert.deepEqual(evaluate(row('MatAMatB'), ctx).rows.map((r) => r.map((v) => v.x)), [[2, 1], [4, 3]]);
  assert.equal(text(realRow(evaluate(['MatA', T('pow', '-1')], ctx).rows[1][0])), '(3)/(2)');
  assert.equal(calc('VctA·VctB', ctx), '32');
  assert.deepEqual(evaluate(row('VctA*VctB'), ctx).items.map((v) => v.x), [-3, 6, -3]);
  throws('MatC', 'undefined', ctx);
});
test('variables, functions, relations', () => {
  const vars = {};
  evaluate(row('7→A'), { store: (n, v) => { vars[n] = v; } });
  assert.equal(calc('2A', { vars }), '14');
  assert.equal(calc('f(3)+1', { functions: { f: ['x', T('pow', '2')] } }), '10');
  assert.equal(evaluate(row('1<2')).v, true);
  assert.equal(evaluate([T('sqrt', '4'), ...row('=2')]).v, true);
});
test('errors', () => {
  throws('1/0', 'math');
  throws('tan(90)', 'math');
  throws([T('sqrt', '-1')], 'math');
  throws('2+', 'syntax');
  throws('1.2.3', 'syntax');
  throws('2)', 'syntax');
  throws('70!', 'math');
  throws('log(0)', 'math');
});
