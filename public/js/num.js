// Values and their arithmetic.
//   real    {x, e}            x: double, e: exact form or null
//   number  {t:'n', re, im}   im is null for real numbers
//   matrix  {t:'m', rows}     rows of reals
//   vector  {t:'v', items}    list of reals
//   pair    {t:'p', items}    labelled results such as quotient and remainder
//   bool    {t:'b', v}
import * as X from './exact.js';

export class CalcError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const TEXT = {
  math: 'Not defined, or outside the calculator’s range',
  syntax: 'Check how the expression is written',
  argument: 'An argument has the wrong type or value',
  dimension: 'The dimensions do not match',
  undefined: 'This has not been defined yet',
  converge: 'No answer found; try another starting value or range',
};
export const fail = (code, message) => { throw new CalcError(code, message || TEXT[code]); };

// ---- reals ----
export function real(x, e = null) {
  if (Number.isNaN(x) || Math.abs(x) >= 1e100) fail('math');
  return { x: Math.abs(x) < 1e-99 ? 0 : x, e };
}
export const fromExact = (e) => real(X.toNumber(e), e);
export const int = (n) => ({ x: n, e: X.rat(n) });
export const ZERO = int(0), ONE = int(1);
const pick = (e, x) => (e ? fromExact(e) : real(x));

export function radd(a, b) {
  const e = X.add(a.e, b.e);
  if (e) return fromExact(e);
  const s = a.x + b.x;
  // Residue of a cancellation in the last bits counts as zero.
  return real(Math.abs(s) < 4e-15 * Math.max(Math.abs(a.x), Math.abs(b.x)) ? 0 : s);
}
export const rneg = (a) => ({ x: -a.x || 0, e: X.neg(a.e) });
export const rsub = (a, b) => radd(a, rneg(b));
export const rmul = (a, b) => (a.e?.length === 0 || b.e?.length === 0 ? ZERO : pick(X.mul(a.e, b.e), a.x * b.x));
export function rdiv(a, b) {
  if (b.x === 0) fail('math');
  return pick(X.div(a.e, b.e), a.x / b.x);
}
export const isInt = (r) => (r.e ? X.isInteger(r.e) : Number.isInteger(r.x));
export const rcmp = (a, b) => {
  const d = rsub(a, b);
  return d.e ? Math.sign(d.x) : Math.abs(d.x) <= 1e-13 * Math.max(Math.abs(a.x), Math.abs(b.x)) ? 0 : Math.sign(d.x);
};
export const toInt = (r) => (isInt(r) && Math.abs(r.x) < 1e15 ? Math.round(r.x) : fail('argument'));

export const rsqrt = (a) => (a.x < 0 ? fail('math') : pick(X.sqrt(a.e), Math.sqrt(a.x)));

export function rpow(a, b) {
  if (isInt(b) && Math.abs(b.x) < 1e9) {
    if (a.x === 0 && b.x <= 0) fail('math');
    return pick(X.powInt(a.e, Math.round(b.x)), a.x ** Math.round(b.x));
  }
  if (a.x === 0) return b.x > 0 ? ZERO : fail('math');
  if (X.isRational(b.e)) {
    const [p, q] = X.ratio(b.e);
    if (q < 1000n) {
      const n = Number(q), m = Number(p);
      if (a.x < 0 && n % 2 === 0) fail('math');
      const root = n === 2 ? X.sqrt(a.e) : X.rootInt(a.e, n);
      const e = root && X.powInt(root, m);
      if (e) return fromExact(e);
      const mag = Math.abs(a.x) ** b.x;
      return real(a.x < 0 && m % 2 ? -mag : mag);
    }
  }
  return a.x < 0 ? fail('math') : real(a.x ** b.x);
}

export function rroot(n, a) {
  if (n.x === 0) fail('math');
  if (n.x === 3 && !X.rootInt(a.e, 3)) return real(Math.cbrt(a.x));
  return rpow(a, rdiv(ONE, n));
}

// ---- angles and trigonometry ----
const DEG_PER = { deg: [1n, 1n], grad: [9n, 10n] };

// The angle in degrees as an exact rational, or null.
function degreesOf(a, unit) {
  if (!a.e) return null;
  if (a.e.length === 0) return a.e;
  if (unit === 'rad') {
    const t = a.e[0];
    return a.e.length === 1 && t.k === 1 && t.n === 1 ? X.rat(t.p * 180n, t.q) : null;
  }
  return X.isRational(a.e) ? X.mul(a.e, X.rat(...DEG_PER[unit])) : null;
}
export const toRad = (x, unit) => (unit === 'rad' ? x : (x * Math.PI) / (unit === 'deg' ? 180 : 200));
export const fromRad = (x, unit) => (unit === 'rad' ? x : (x / Math.PI) * (unit === 'deg' ? 180 : 200));
export function fromDegrees(d, unit) {
  return fromExact(unit === 'rad' ? X.mul(X.mul(d, X.rat(1, 180)), X.PI) : X.div(d, X.rat(...DEG_PER[unit])));
}
export function convertAngle(a, from, to) {
  if (from === to) return a;
  const d = degreesOf(a, from);
  return d ? fromDegrees(d, to) : real(fromRad(toRad(a.x, from), to));
}

const surd = (...ts) => X.normalize(ts.map(([p, q, n]) => ({ p: BigInt(p), q: BigInt(q), n, k: 0 })));
const SIN = [
  X.rat(0), surd([1, 4, 6], [-1, 4, 2]), X.rat(1, 2), surd([1, 2, 2]), surd([1, 2, 3]),
  surd([1, 4, 6], [1, 4, 2]), X.rat(1),
]; // sine of 0°, 15°, … 90°

function sinDegrees(d) {
  const [p, q] = X.ratio(d);
  const full = 360n * q;
  let m = ((p % full) + full) % full; // m/q in [0, 360)
  let sign = 1;
  if (m >= 180n * q) { m -= 180n * q; sign = -1; }
  if (m > 90n * q) m = 180n * q - m;
  if (m % (15n * q) === 0n) {
    const e = SIN[Number(m / (15n * q))];
    return fromExact(sign < 0 ? X.neg(e) : e);
  }
  return real(sign * Math.sin((Number(m) / Number(q)) * (Math.PI / 180)));
}
export function rsin(a, unit) {
  const d = degreesOf(a, unit);
  return d ? sinDegrees(d) : real(Math.sin(toRad(a.x, unit)));
}
export function rcos(a, unit) {
  const d = degreesOf(a, unit);
  return d ? sinDegrees(X.add(d, X.rat(90))) : real(Math.cos(toRad(a.x, unit)));
}
export const rtan = (a, unit) => rdiv(rsin(a, unit), rcos(a, unit));

function arc(a, unit, f, table) {
  if (a.e) {
    const k = X.key(a.e);
    for (const [d, e] of table) if (e && X.key(e) === k) return fromDegrees(X.rat(d), unit);
  }
  return real(fromRad(f(a.x), unit));
}
const signedSin = (i) => (i < 0 ? X.neg(SIN[-i]) : SIN[i]);
const steps = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
const ASIN = steps.map((i) => [i * 15, signedSin(i)]);
const ACOS = steps.map((i) => [90 - i * 15, signedSin(i)]);
const ATAN = steps.slice(1, -1).map((i) => [i * 15, X.div(signedSin(i), SIN[6 - Math.abs(i)])]);
export const rasin = (a, u) => (Math.abs(a.x) > 1 ? fail('math') : arc(a, u, Math.asin, ASIN));
export const racos = (a, u) => (Math.abs(a.x) > 1 ? fail('math') : arc(a, u, Math.acos, ACOS));
export const ratan = (a, u) => arc(a, u, Math.atan, ATAN);

export function ratan2(y, x, unit) {
  if (x.x === 0 && y.x === 0) fail('math');
  if (x.x === 0) return fromDegrees(X.rat(y.x > 0 ? 90 : -90), unit);
  const base = ratan(rdiv(y, x), unit);
  if (x.x > 0) return base;
  const half = fromDegrees(X.rat(180), unit);
  return y.x < 0 ? rsub(base, half) : radd(base, half);
}

export function rlog(base, a) {
  if (a.x <= 0 || base.x <= 0 || base.x === 1) fail('math');
  const v = Math.log(a.x) / Math.log(base.x);
  if (X.isRational(a.e) && X.isRational(base.e)) {
    for (let d = 1; d <= 6; d++) {
      const n = Math.round(v * d);
      if (Math.abs(v * d - n) > 1e-9) continue;
      const l = X.powInt(a.e, d), r = X.powInt(base.e, n);
      if (l && r && X.key(l) === X.key(r)) return fromExact(X.rat(n, d));
    }
  }
  return real(base.x === 10 ? Math.log10(a.x) : v);
}

export function factorial(a) {
  if (!isInt(a) || a.x < 0 || a.x > 69) fail('math');
  let r = 1n;
  for (let i = 2n; i <= BigInt(Math.round(a.x)); i++) r *= i;
  return { x: Number(r), e: X.rat(r) };
}
export function permutations(n, r, choose) {
  if (!isInt(n) || !isInt(r) || r.x < 0 || n.x < r.x || n.x >= 1e10) fail('math');
  const N = BigInt(Math.round(n.x));
  let R = BigInt(Math.round(r.x));
  if (choose && R > N - R) R = N - R;
  let v = 1n;
  for (let i = 0n; i < R; i++) {
    v *= N - i;
    if (choose) v /= i + 1n;
    if (v >= 10n ** 100n) fail('math');
  }
  return real(Number(v), X.rat(v));
}

// ---- numbers (real or complex) ----
export const num = (re, im = null) => ({ t: 'n', re, im: im && im.x === 0 ? null : im });
export const N = (n) => num(int(n));
export const F = (x) => num(real(x));
export const asReal = (v) => (v.t === 'n' && !v.im ? v.re : fail(v.t === 'n' ? 'math' : 'argument'));
const imOf = (v) => v.im || ZERO;

const cadd = (a, b) => num(radd(a.re, b.re), a.im || b.im ? radd(imOf(a), imOf(b)) : null);
const cneg = (a) => num(rneg(a.re), a.im && rneg(a.im));
function cmul(a, b) {
  if (!a.im && !b.im) return num(rmul(a.re, b.re));
  return num(rsub(rmul(a.re, b.re), rmul(imOf(a), imOf(b))), radd(rmul(a.re, imOf(b)), rmul(imOf(a), b.re)));
}
function cdiv(a, b) {
  if (!b.im) return num(rdiv(a.re, b.re), a.im && rdiv(a.im, b.re));
  const d = radd(rmul(b.re, b.re), rmul(b.im, b.im));
  const n = cmul(a, num(b.re, rneg(b.im)));
  return num(rdiv(n.re, d), n.im && rdiv(n.im, d));
}
export const cabs = (a) => (a.im ? rsqrt(radd(rmul(a.re, a.re), rmul(a.im, a.im)))
  : { x: Math.abs(a.re.x), e: a.re.x < 0 ? X.neg(a.re.e) : a.re.e });
export const carg = (a, unit) => ratan2(imOf(a), a.re, unit);
export const polar = (r, th, unit) => num(rmul(r, rcos(th, unit)), rmul(r, rsin(th, unit)));
export const conj = (a) => num(a.re, a.im && rneg(a.im));

export function csqrt(a, complex) {
  if (!a.im) {
    if (a.re.x >= 0) return num(rsqrt(a.re));
    return complex ? num(ZERO, rsqrt(rneg(a.re))) : fail('math');
  }
  const r = cabs(a), half = fromExact(X.rat(1, 2));
  const re = rsqrt(rmul(radd(r, a.re), half));
  const im = rsqrt(rmul(rsub(r, a.re), half));
  return num(re, a.im.x < 0 ? rneg(im) : im);
}
export function cpow(a, b, complex) {
  if (!a.im && !b.im) {
    if (!(complex && a.re.x < 0 && !isInt(b.re))) return num(rpow(a.re, b.re));
    if (b.re.e && X.key(b.re.e) === '1/2r1p0') return csqrt(a, true);
  }
  if (!b.im && isInt(b.re) && Math.abs(b.re.x) <= 1000) {
    let n = Math.abs(Math.round(b.re.x)), r = N(1), base = a;
    for (; n; n >>= 1) { if (n & 1) r = cmul(r, base); if (n > 1) base = cmul(base, base); }
    return b.re.x < 0 ? cdiv(N(1), r) : r;
  }
  if (!complex) fail('math');
  const lr = Math.log(cabs(a).x), th = carg(a, 'rad').x, c = b.re.x, d = imOf(b).x;
  return polar(real(Math.exp(c * lr - d * th)), real(d * lr + c * th), 'rad');
}

// ---- matrices and vectors ----
export const mat = (rows) => ({ t: 'm', rows });
export const vec = (items) => ({ t: 'v', items });
const mapV = (v, f) => (v.t === 'm' ? mat(v.rows.map((r) => r.map(f))) : vec(v.items.map(f)));
const shape = (v) => (v.t === 'm' ? `${v.rows.length}x${v.rows[0].length}` : `v${v.items.length}`);

export function identity(n) {
  return mat(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO))));
}
export const transpose = (m) => mat(m.rows[0].map((_, j) => m.rows.map((r) => r[j])));
const sumOf = (list) => list.reduce(radd, ZERO);
function matmul(a, b) {
  if (a.rows[0].length !== b.rows.length) fail('dimension');
  return mat(a.rows.map((r) => b.rows[0].map((_, j) => sumOf(r.map((v, k) => rmul(v, b.rows[k][j]))))));
}
// Gauss elimination with partial pivoting. Returns the echelon form, determinant and pivots.
export function eliminate(rows, reduced, cols = rows[0].length) {
  const m = rows.map((r) => [...r]);
  let det = ONE, row = 0;
  const pivots = [];
  for (let c = 0; c < cols && row < m.length; c++) {
    let best = row;
    for (let i = row + 1; i < m.length; i++) if (Math.abs(m[i][c].x) > Math.abs(m[best][c].x)) best = i;
    if (m[best][c].x === 0) { det = ZERO; continue; }
    if (best !== row) { [m[best], m[row]] = [m[row], m[best]]; det = rneg(det); }
    const pv = m[row][c];
    det = rmul(det, pv);
    m[row] = m[row].map((v) => rdiv(v, pv));
    for (let i = reduced ? 0 : row + 1; i < m.length; i++) {
      if (i === row || m[i][c].x === 0) continue;
      const f = m[i][c];
      m[i] = m[i].map((v, j) => (j === c ? ZERO : rsub(v, rmul(f, m[row][j]))));
    }
    pivots.push(c);
    row++;
  }
  if (row < m.length) det = ZERO;
  return { rows: m, det, pivots };
}
const square = (m) => (m.t === 'm' && m.rows.length === m.rows[0].length ? m : fail(m.t === 'm' ? 'dimension' : 'argument'));
export const det = (m) => eliminate(square(m).rows, false).det;
export function matInv(m) {
  const n = square(m).rows.length;
  const r = eliminate(m.rows.map((row, i) => [...row, ...identity(n).rows[i]]), true, n);
  return r.pivots.length < n ? fail('math', 'This matrix has no inverse') : mat(r.rows.map((row) => row.slice(n)));
}
const needV = (v) => (v.t === 'v' ? v : fail('argument'));
export function dot(a, b) {
  if (needV(a).items.length !== needV(b).items.length) fail('dimension');
  return sumOf(a.items.map((v, i) => rmul(v, b.items[i])));
}
export function cross(a, b) {
  const [p, q] = [needV(a), needV(b)].map((v) => [...v.items, ZERO].slice(0, 3));
  if (a.items.length !== b.items.length) fail('dimension');
  const m = (i, j) => rsub(rmul(p[i], q[j]), rmul(p[j], q[i]));
  return vec([m(1, 2), m(2, 0), m(0, 1)]);
}
export const norm = (v) => rsqrt(dot(v, v));
export const unitVector = (v) => { const n = norm(v); return mapV(v, (c) => rdiv(c, n)); };

// ---- operations on any value ----
const isN = (v) => v.t === 'n';
const listy = (v) => v.t === 'm' || v.t === 'v';
export function add(a, b) {
  if (isN(a) && isN(b)) return cadd(a, b);
  if (!listy(a) || a.t !== b.t) fail('argument');
  if (shape(a) !== shape(b)) fail('dimension');
  return a.t === 'm' ? mat(a.rows.map((r, i) => r.map((v, j) => radd(v, b.rows[i][j]))))
    : vec(a.items.map((v, i) => radd(v, b.items[i])));
}
export const neg = (a) => (isN(a) ? cneg(a) : listy(a) ? mapV(a, rneg) : fail('argument'));
export const sub = (a, b) => add(a, neg(b));
export function mul(a, b) {
  if (isN(a) && isN(b)) return cmul(a, b);
  if (isN(a) && listy(b)) return mapV(b, (v) => rmul(asReal(a), v));
  if (isN(b) && listy(a)) return mapV(a, (v) => rmul(v, asReal(b)));
  if (a.t === 'm' && b.t === 'm') return matmul(a, b);
  if (a.t === 'v' && b.t === 'v') return cross(a, b);
  return fail('argument');
}
export function div(a, b) {
  if (isN(a) && isN(b)) return cdiv(a, b);
  return listy(a) && isN(b) ? mapV(a, (v) => rdiv(v, asReal(b))) : fail('argument');
}
export function pow(a, b, complex) {
  if (isN(a) && isN(b)) return cpow(a, b, complex);
  if (a.t !== 'm' || !isN(b)) fail('argument');
  let n = toInt(asReal(b));
  if (n < -1 || n > 20) fail('argument');
  if (n === -1) return matInv(a);
  let r = identity(square(a).rows.length);
  while (n--) r = matmul(r, a);
  return r;
}
export const abs = (a) => (isN(a) ? num(cabs(a)) : a.t === 'v' ? num(norm(a))
  : mapV(a, (v) => cabs(num(v))));
