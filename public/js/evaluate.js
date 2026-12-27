// Syntax tree -> value. The context carries angle unit, variables, functions and memories.
import * as V from './num.js';
import * as X from './exact.js';
import { parse } from './parse.js';
import { TOKENS } from './tokens.js';
import { derivative, integrate } from './calculus.js';

const { fail, num, N, F, asReal } = V;

function decimal(s, rec = '') {
  const [a = '', b = ''] = s.split('.');
  const base = 10n ** BigInt(b.length), whole = BigInt(a + b || '0');
  if (!rec) return V.fromExact(X.rat(whole, base) ?? null) ?? fail('math');
  const nines = 10n ** BigInt(rec.length) - 1n;
  return V.fromExact(X.rat(whole * nines + BigInt(rec), base * nines));
}
export function literal(s) { // plain decimal or scientific notation, for constants
  const [m, exp = '0'] = s.split('e');
  const e = X.mul(decimal(m).e, X.powInt(X.rat(10), Number(exp)));
  return e ? V.fromExact(e) : V.real(Number(s));
}
const factorOf = (f) => (f.includes('/') ? V.fromExact(X.rat(...f.split('/'))) : literal(f));

const pair = (...items) => ({ t: 'p', items: items.map(([label, value]) => ({ label, value: num(value) })) });
const real1 = (f) => (c, a) => num(f(asReal(a), c.angle));
const gcdBig = (a, b) => { a = BigInt(V.toInt(asReal(a))); b = BigInt(V.toInt(asReal(b))); return [a, b, X.bgcd(a, b)]; };
const fromBig = (b) => num(V.real(Number(b), X.rat(b)));
const trunc = (floor) => real1((r) => {
  if (r.e && X.isRational(r.e)) {
    const [p, q] = X.ratio(r.e);
    return V.fromExact(X.rat(p / q - (floor && p < 0n && p % q ? 1n : 0n)));
  }
  return V.real(floor ? Math.floor(r.x) : Math.trunc(r.x));
});
const hyp = (f, ok = () => true) => real1((r) => (ok(r.x) ? V.real(f(r.x)) : fail('math')));
const needM = (v) => (v.t === 'm' ? v : fail('argument'));
const stat = (f) => (c, ...a) => {
  const list = a.flatMap((v) => (v.t === 'l' ? v.items : [asReal(v)]));
  return list.length ? num(f(list)) : fail('argument');
};
const sumR = (l) => l.reduce(V.radd, V.ZERO);

const FN = {
  sin: real1(V.rsin), cos: real1(V.rcos), tan: real1(V.rtan),
  asin: real1(V.rasin), acos: real1(V.racos), atan: real1(V.ratan),
  sinh: hyp(Math.sinh), cosh: hyp(Math.cosh), tanh: hyp(Math.tanh),
  asinh: hyp(Math.asinh), acosh: hyp(Math.acosh, (x) => x >= 1), atanh: hyp(Math.atanh, (x) => Math.abs(x) < 1),
  ln: real1((r) => (r.x > 0 ? V.real(Math.log(r.x), r.x === 1 ? [] : null) : fail('math'))),
  log: (c, a, b) => num(b ? V.rlog(asReal(a), asReal(b)) : V.rlog(V.int(10), asReal(a))),
  Pol: (c, x, y) => { const z = num(asReal(x), asReal(y)); return pair(['r', V.cabs(z)], ['θ', V.carg(z, c.angle)]); },
  Rec: (c, r, th) => { const z = V.polar(asReal(r), asReal(th), c.angle); return pair(['x', z.re], ['y', z.im || V.ZERO]); },
  GCD: (c, ...l) => l.reduce((a, b) => fromBig(gcdBig(a, b)[2])),
  LCM: (c, ...l) => l.reduce((x, y) => { const [a, b, g] = gcdBig(x, y); const v = g ? (a / g) * b : 0n; return fromBig(v < 0n ? -v : v); }),
  Int: trunc(false), Intg: trunc(true),
  Rnd: real1((r) => literal(String(Number(r.x.toPrecision(10))))),
  RanInt: (c, a, b) => {
    const lo = V.toInt(asReal(a)), hi = V.toInt(asReal(b));
    return lo > hi ? fail('argument') : N(lo + Math.floor(Math.random() * (hi - lo + 1)));
  },
  f: (c, a) => callUser(c, 'f', a), g: (c, a) => callUser(c, 'g', a),
  Arg: (c, a) => (a.t === 'n' ? num(V.carg(a, c.angle)) : fail('argument')),
  Conj: (c, a) => (a.t === 'n' ? V.conj(a) : fail('argument')),
  ReP: (c, a) => (a.t === 'n' ? num(a.re) : fail('argument')),
  ImP: (c, a) => (a.t === 'n' ? num(a.im || V.ZERO) : fail('argument')),
  det: (c, a) => num(V.det(needM(a))), Trn: (c, a) => V.transpose(needM(a)),
  Ref: (c, a) => V.mat(V.eliminate(needM(a).rows, false).rows),
  Rref: (c, a) => V.mat(V.eliminate(needM(a).rows, true).rows),
  Identity: (c, a) => { const n = V.toInt(asReal(a)); return n >= 1 && n <= 4 ? V.identity(n) : fail('argument'); },
  Angle: (c, a, b) => num(V.racos(V.rdiv(V.dot(a, b), V.rmul(V.norm(a), V.norm(b))), c.angle)),
  UnitV: (c, a) => (a.t === 'v' ? V.unitVector(a) : fail('argument')),
  Sum: (c, ...a) => num(sumR(a.flatMap((v) => (v.t === 'l' ? v.items : [asReal(v)])))), Mean: stat((l) => V.rdiv(sumR(l), V.int(l.length))),
  Min: stat((l) => l.reduce((a, b) => (b.x < a.x ? b : a))), Max: stat((l) => l.reduce((a, b) => (b.x > a.x ? b : a))),
};
const ARITY = { Pol: 2, Rec: 2, RanInt: 2, Angle: 2, log: [1, 2], GCD: [2, 9], LCM: [2, 9], Sum: [1, 9], Mean: [1, 9], Min: [1, 9], Max: [1, 9] };

function callUser(c, name, arg) {
  const row = c.functions?.[name];
  if (!row?.length) fail('undefined', `Define ${name}(x) in the Table app first`);
  if ((c.depth || 0) > 8) fail('math', 'The functions refer to each other in a loop');
  return ev(parse(row), { ...c, depth: (c.depth || 0) + 1, vars: { ...c.vars, x: arg } });
}
const quick = (c, node, name = 'x') => {
  const inner = { ...c, fast: true, vars: { ...c.vars } };
  return (x) => { inner.vars[name] = { t: 'n', re: { x, e: null }, im: null }; return asReal(ev(node, inner)).x; };
};
function series(c, [lo, hi, body], step, start) {
  const a = V.toInt(asReal(ev(lo, c))), b = V.toInt(asReal(ev(hi, c)));
  if (a > b) fail('argument');
  if (b - a > 1e6) fail('argument', 'Too many terms (the limit is one million)');
  const inner = { ...c, fast: c.fast || b - a > 5000, vars: { ...c.vars } };
  let r = start;
  for (let i = a; i <= b; i++) { inner.vars.x = N(i); r = step(r, ev(body, inner)); }
  return r;
}
const BIN = {
  '+': V.add, '-': V.sub, '*': V.mul, '/': V.div,
  '·': (a, b) => num(V.dot(a, b)),
  P: (a, b) => num(V.permutations(asReal(a), asReal(b), false)),
  'C(n,r)': (a, b) => num(V.permutations(asReal(a), asReal(b), true)),
  '÷R': (a, b) => {
    const p = V.toInt(asReal(a)), q = V.toInt(asReal(b));
    if (q === 0) fail('math');
    const quot = Math.trunc(p / q);
    return pair(['Quotient', V.int(quot)], ['Remainder', V.int(p - quot * q)]);
  },
};
const REL = {
  '=': (d) => d === 0, '≠': (d) => d !== 0, '<': (d) => d < 0, '>': (d) => d > 0, '≤': (d) => d <= 0, '≥': (d) => d >= 0,
};

export function ev(n, c) {
  switch (n.k) {
    case 'num': return c.fast && !n.rec ? F(Number(n.s)) : num(decimal(n.s, n.rec));
    case 'neg': return V.neg(ev(n.a, c));
    case 'bin': {
      const a = ev(n.a, c), b = ev(n.b, c);
      return n.op === '∠' ? V.polar(asReal(a), asReal(b), c.angle) : BIN[n.op](a, b);
    }
    case 'pow': return V.pow(ev(n.a, c), ev(n.b, { ...c, fast: false }), c.complex);
    case 'e10': return V.mul(ev(n.a, c), num(V.rpow(V.int(10), V.int(V.toInt(asReal(ev(n.b, { ...c, fast: false })))))));
    case 'frac': return V.div(ev(n.args[0], c), ev(n.args[1], c));
    case 'mixed': {
      const [w, p, q] = n.args.map((a) => ev(a, c));
      const part = V.div(p, q);
      return asReal(w).x < 0 ? V.sub(w, part) : V.add(w, part);
    }
    case 'sqrt': { const a = ev(n.args[0], c); return a.t === 'n' ? V.csqrt(a, c.complex) : fail('argument'); }
    case 'root': return num(V.rroot(asReal(ev(n.args[0], c)), asReal(ev(n.args[1], c))));
    case 'abs': return V.abs(ev(n.args[0], c));
    case 'logb': return num(V.rlog(asReal(ev(n.args[0], c)), asReal(ev(n.args[1], c))));
    case 'post': return post(n, c);
    case 'dms': {
      const parts = n.parts.map((p) => p && ev(p, c)); // the array may have a gap
      let r = parts[0];
      const negative = asReal(r).x < 0;
      [60, 3600].forEach((d, i) => { if (parts[i + 1]) r = (negative ? V.sub : V.add)(r, V.div(parts[i + 1], N(d))); });
      return r;
    }
    case 'const': return constant(n.name, c);
    case 'var': return c.vars?.[n.name] ?? N(0);
    case 'mat': return c.mats?.[n.name] ?? fail('undefined', `${n.name} is empty: fill it in first`);
    case 'vec': return c.vecs?.[n.name] ?? fail('undefined', `${n.name} is empty: fill it in first`);
    case 'ref': return c.cell ? c.cell(n.r, n.c) : fail('syntax');
    case 'range': return c.range ? { t: 'l', items: c.range(n.from, n.to) } : fail('syntax');
    case 'fn': {
      const want = [ARITY[n.name] ?? 1].flat(), count = n.args.length;
      if (count < want[0] || count > (want[1] ?? want[0])) fail('syntax', `${n.name}( ) takes ${want.join(' to ')} value${want.at(-1) > 1 ? 's' : ''}`);
      return (FN[n.name] ?? fail('syntax'))(c, ...n.args.map((a) => ev(a, c)));
    }
    case 'integ': {
      const [a, b] = n.args.slice(0, 2).map((v) => asReal(ev(v, c)).x);
      const v = integrate(quick(c, n.args[2]), a, b);
      return num(V.real(v, c.fast ? null : X.recognize(v)));
    }
    case 'deriv': {
      const v = derivative(quick(c, n.args[0]), asReal(ev(n.args[1], c)).x);
      return num(V.real(v, c.fast ? null : X.recognize(v, 1e-11, 100)));
    }
    case 'sum': return series(c, n.args, V.add, N(0));
    case 'prod': return series(c, n.args, V.mul, N(1));
    case 'rel': {
      const vals = n.args.map((a) => ev(a, c));
      return { t: 'b', v: n.ops.every((op, i) => {
        const d = V.sub(vals[i], vals[i + 1]);
        if (d.im) return op === '≠';
        return REL[op](V.rcmp(asReal(vals[i]), asReal(vals[i + 1])));
      }) };
    }
    case 'store': {
      const v = ev(n.arg, c);
      if (v.t !== 'n') fail('argument');
      c.store?.(n.name, v);
      return v;
    }
    default: return fail('syntax');
  }
}
function post({ op, a }, c) {
  const v = ev(a, c), t = TOKENS.get(op);
  if (op === '!') return num(V.factorial(asReal(v)));
  if (op === '%') return V.div(v, N(100));
  if (t.angle) return num(V.convertAngle(asReal(v), t.angle, c.angle));
  if (t.exp) return V.mul(v, num(V.rpow(V.int(10), V.int(t.exp))));
  const { f, offset = 0, inverse } = t.conv, k = num(factorOf(f));
  return inverse ? V.sub(V.div(v, k), N(offset)) : V.mul(V.add(v, N(offset)), k);
}
function constant(name, c) {
  const t = TOKENS.get(name);
  if (t.physical) return num(literal(t.value));
  switch (name) {
    case 'π': return num(V.fromExact(X.PI));
    case 'e': return F(Math.E);
    case 'i': return c.complex ? num(V.ZERO, V.ONE) : fail('math', 'i works in the Complex app');
    case 'Ans': return c.ans ?? N(0);
    case 'PreAns': return c.preAns ?? N(0);
    default: return num(literal((Math.floor(Math.random() * 1000) / 1000).toFixed(3)));
  }
}
export const evaluate = (row, ctx) => ev(parse(row), { angle: 'deg', ...ctx });
// A row as a function of one variable, for tables, solvers and graphs.
export const asFunction = (row, ctx, name = 'x') => quick({ angle: 'deg', ...ctx }, parse(row), name);
