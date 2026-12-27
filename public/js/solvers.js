// Linear systems, polynomials and polynomial inequalities.
import * as X from './exact.js';
import * as V from './num.js';
import { fail } from './num.js';

// rows: augmented matrix of reals. Returns {items} or {none: 'infinite' | 'none'}.
export function linearSystem(rows) {
  const n = rows.length;
  const r = V.eliminate(rows, true, n);
  if (r.pivots.length === n) return { items: r.rows.map((row) => row[n]) };
  const inconsistent = r.rows.some((row) => row.slice(0, n).every((v) => v.x === 0) && Math.abs(row[n].x) > 1e-12);
  return { none: inconsistent ? 'none' : 'infinite' };
}

const horner = (c, z) => c.reduce(([re, im], k) => [re * z[0] - im * z[1] + k, re * z[1] + im * z[0]], [0, 0]);
// All complex roots at once (Durand–Kerner), for leading coefficient 1.
function approximate(coef) {
  const c = coef.map((v) => v / coef[0]), n = c.length - 1;
  const radius = 1 + Math.max(...c.slice(1).map(Math.abs));
  let z = Array.from({ length: n }, (_, i) => [Math.cos(0.4 + (2 * Math.PI * i) / n), Math.sin(0.4 + (2 * Math.PI * i) / n)].map((v) => v * Math.min(radius, 10)));
  for (let it = 0; it < 500; it++) {
    let move = 0;
    z = z.map((zi, i) => {
      let [dr, di] = [1, 0];
      z.forEach((zj, j) => {
        if (i === j) return;
        const a = zi[0] - zj[0], b = zi[1] - zj[1];
        [dr, di] = [dr * a - di * b, dr * b + di * a];
      });
      const [pr, pi] = horner(c, zi), m = dr * dr + di * di || 1e-300;
      const step = [(pr * dr + pi * di) / m, (pi * dr - pr * di) / m];
      move = Math.max(move, Math.hypot(...step));
      return [zi[0] - step[0], zi[1] - step[1]];
    });
    if (move < 1e-15 * radius) break;
  }
  return z;
}
const evalExact = (coef, r) => coef.reduce((s, c) => V.radd(V.rmul(s, r), c), V.ZERO);

function quadratic([a, b, c]) {
  const twoA = V.rmul(V.int(2), a), mid = V.rdiv(V.rneg(b), twoA);
  const disc = V.rsub(V.rmul(b, b), V.rmul(V.int(4), V.rmul(a, c)));
  if (disc.x === 0) return [V.num(mid), V.num(mid)];
  const w = V.rdiv(V.rsqrt({ x: Math.abs(disc.x), e: disc.x < 0 ? X.neg(disc.e) : disc.e }), V.num(twoA).re);
  const half = w.x < 0 ? V.rneg(w) : w;
  if (disc.x < 0) return [V.num(mid, half), V.num(mid, V.rneg(half))];
  if (disc.e || Math.abs(mid.x) < half.x * 1e3) return [V.num(V.radd(mid, half)), V.num(V.rsub(mid, half))];
  const big = mid.x < 0 ? V.rsub(mid, half) : V.radd(mid, half); // avoids cancellation
  return [V.num(big), V.num(V.rdiv(c, V.rmul(a, big)))];
}

// coef: reals, highest degree first. Returns every root (with multiplicity), real ones first.
export function polynomialRoots(coef) {
  if (coef[0].x === 0) fail('math', 'The leading coefficient cannot be zero');
  let c = coef;
  const found = [];
  // Peel off rational roots, checked exactly, so what is left is often a quadratic.
  peel: while (c.length > 3 && c.every((v) => X.isRational(v.e))) {
    for (const [re, im] of approximate(c.map((v) => v.x))) {
      if (Math.abs(im) > 1e-3 * Math.max(1, Math.abs(re))) continue;
      const guess = [1e-10, 1e-6, 1e-4, 1e-3].map((tol) => X.recognize(re, tol, 1000)).filter((e) => e && X.isRational(e));
      const e = guess.find((g) => X.isRational(g) && evalExact(c, V.fromExact(g)).e?.length === 0);
      if (!e) continue;
      const r = V.fromExact(e), q = [];
      c.slice(0, -1).reduce((s, k) => { const v = V.radd(V.rmul(s, r), k); q.push(v); return v; }, V.ZERO);
      found.push(V.num(r));
      c = q;
      continue peel;
    }
    break;
  }
  if (c.length === 2) found.push(V.num(V.rdiv(V.rneg(c[1]), c[0])));
  else if (c.length === 3) found.push(...quadratic(c));
  else {
    const size = Math.max(...c.map((v) => Math.abs(v.x)));
    for (const [re, im] of approximate(c.map((v) => v.x))) {
      const real = Math.abs(im) < 1e-9 * Math.max(1, Math.hypot(re, im))
        || (Math.abs(im) < 1e-4 && Math.abs(horner(c.map((v) => v.x), [re, 0])[0]) < 1e-13 * size);
      const tidy = (v) => (Math.abs(v) < 1e-14 ? 0 : v);
      found.push(real ? V.F(tidy(re)) : V.num(V.real(tidy(re)), V.real(im)));
    }
  }
  return found.sort((a, b) => !!a.im - !!b.im || b.re.x - a.re.x || (b.im?.x ?? 0) - (a.im?.x ?? 0));
}
// Vertex of ax² + bx + c.
export function vertex([a, b, c]) {
  const x = V.rdiv(V.rneg(b), V.rmul(V.int(2), a));
  return { x, y: evalExact([a, b, c], x), kind: a.x > 0 ? 'minimum' : 'maximum' };
}

// Solution of p(x) op 0 as a list of intervals {lo, hi, closed}, null ends meaning ±∞.
export function inequality(coef, op) {
  const roots = polynomialRoots(coef).filter((r) => !r.im).map((r) => r.re).reverse()
    .filter((r, i, l) => i === 0 || Math.abs(r.x - l[i - 1].x) > 1e-7 * Math.max(1, Math.abs(r.x)));
  const f = (x) => coef.reduce((s, k) => s * x + k.x, 0);
  const closed = op === '≤' || op === '≥', want = op === '>' || op === '≥' ? 1 : -1;
  const out = [];
  for (let i = 0; i <= roots.length; i++) {
    const lo = roots[i - 1] ?? null, hi = roots[i] ?? null;
    const probe = lo && hi ? (lo.x + hi.x) / 2 : lo ? lo.x + 1 + Math.abs(lo.x) : hi ? hi.x - 1 - Math.abs(hi.x) : 0;
    if (Math.sign(f(probe)) === want) {
      const last = out.at(-1);
      if (closed && last && last.hi === lo) last.hi = hi; else out.push({ lo, hi, closed });
    } else if (closed && lo && out.at(-1)?.hi !== lo) out.push({ lo, hi: lo, closed });
  }
  return out;
}
