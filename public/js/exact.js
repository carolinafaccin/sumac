// Exact numbers: finite sums of (p/q)·√n·π^k, with BigInt p, q, squarefree n and integer k.
// An exact number is an array of terms {p, q, n, k}. Every operation returns null when
// the result has no such form or grows too large, and the caller falls back to floating point.

const MAX = 10n ** 40n;
const MAX_TERMS = 4;

const babs = (a) => (a < 0n ? -a : a);
export function bgcd(a, b) {
  a = babs(a); b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function normalize(terms) {
  const map = new Map();
  for (const t of terms) {
    const key = `${t.n}|${t.k}`;
    const o = map.get(key);
    map.set(key, o ? { ...t, p: o.p * t.q + t.p * o.q, q: o.q * t.q } : t);
  }
  const out = [];
  for (const t of map.values()) {
    if (t.p === 0n) continue;
    const g = bgcd(t.p, t.q) * (t.q < 0n ? -1n : 1n);
    const p = t.p / g, q = t.q / g;
    if (babs(p) > MAX || q > MAX) return null;
    out.push({ p, q, n: t.n, k: t.k });
  }
  if (out.length > MAX_TERMS) return null;
  return out.sort((a, b) => a.k - b.k || a.n - b.n);
}

export const rat = (p, q = 1n) => normalize([{ p: BigInt(p), q: BigInt(q), n: 1, k: 0 }]);
export const PI = [{ p: 1n, q: 1n, n: 1, k: 1 }];
export const isRational = (e) => !!e && (e.length === 0 || (e.length === 1 && e[0].n === 1 && e[0].k === 0));
export const ratio = (e) => (e.length ? [e[0].p, e[0].q] : [0n, 1n]);
export const isInteger = (e) => isRational(e) && ratio(e)[1] === 1n;
export const key = (e) => e.map((t) => `${t.p}/${t.q}r${t.n}p${t.k}`).join('+');

export function toNumber(e) {
  let s = 0;
  for (const t of e) {
    let v = Number(t.p) / Number(t.q);
    if (t.n !== 1) v *= Math.sqrt(t.n);
    if (t.k) v *= Math.PI ** t.k;
    s += v;
  }
  return s;
}

export const add = (a, b) => (a && b ? normalize([...a, ...b]) : null);
export const neg = (a) => a && a.map((t) => ({ ...t, p: -t.p }));

// n = s²·m with m squarefree; null when n is too large to factor quickly.
export function squarefree(n) {
  if (n > 1e12) return null;
  let s = 1, m = 1;
  for (let d = 2; d * d <= n; d += d === 2 ? 1 : 2) {
    let c = 0;
    while (n % d === 0) { n /= d; c++; }
    s *= d ** (c >> 1);
    if (c & 1) m *= d;
  }
  return [s, m * n];
}

export function mul(a, b) {
  if (!a || !b) return null;
  const out = [];
  for (const s of a) for (const t of b) {
    const r = squarefree(s.n * t.n);
    if (!r) return null;
    out.push({ p: s.p * t.p * BigInt(r[0]), q: s.q * t.q, n: r[1], k: s.k + t.k });
  }
  return normalize(out);
}

export function inv(a) {
  if (!a || a.length === 0 || a.length > 2) return null;
  if (a.length === 1) {
    const { p, q, n, k } = a[0];
    return normalize([{ p: q, q: p * BigInt(n), n, k: -k }]);
  }
  if (a[0].k !== a[1].k) return null;
  const conj = [a[0], { ...a[1], p: -a[1].p }];
  const den = mul(a, conj);
  return den && den.length === 1 ? mul(conj, inv(den)) : null;
}

export const div = (a, b) => (a && b ? mul(a, inv(b)) : null);

export function powInt(a, n) {
  if (!a || Math.abs(n) > 400) return null;
  if (n < 0) return powInt(inv(a), -n);
  let r = rat(1);
  for (let base = a; n; n >>= 1) {
    if (n & 1) r = mul(r, base);
    if (n > 1) base = mul(base, base);
    if (!r || !base) return null;
  }
  return r;
}

export function sqrt(a) {
  if (!a) return null;
  if (a.length === 0) return a;
  if (a.length > 1 || a[0].n !== 1 || a[0].k % 2 || a[0].p < 0n) return null;
  const { p, q, k } = a[0];
  // √(p/q) = √p·√q / q, factoring p and q apart keeps the numbers small.
  const x = p <= 10n ** 12n && squarefree(Number(p));
  const y = q <= 10n ** 12n && squarefree(Number(q));
  if (!x || !y) return null;
  const r = squarefree(x[1] * y[1]);
  return r && normalize([{ p: BigInt(x[0]) * BigInt(y[0]) * BigInt(r[0]), q, n: r[1], k: k / 2 }]);
}

function rootBig(v, n) {
  const r = BigInt(Math.round(Number(v) ** (1 / n)));
  return r ** BigInt(n) === v ? r : null;
}

// Exact n-th root of a rational, only when it is rational itself.
export function rootInt(a, n) {
  if (!isRational(a)) return null;
  const [p, q] = ratio(a);
  if (p < 0n && n % 2 === 0) return null;
  const x = rootBig(babs(p), n), y = rootBig(q, n);
  return x === null || y === null ? null : rat(p < 0n ? -x : x, y);
}

// Nearest simple closed form (a rational or a rational multiple of π), used for results
// that were computed numerically, such as integrals.
export function recognize(x, tol = 1e-13, maxDen = 1000) {
  const tryRat = (v) => {
    let [h0, k0, h1, k1] = [0, 1, 1, 0], r = v;
    for (let i = 0; i < 20; i++) {
      const f = Math.floor(r);
      [h0, k0, h1, k1] = [h1, k1, f * h1 + h0, f * k1 + k0];
      if (k1 > maxDen || Math.abs(h1) > 1e9) return null;
      if (Math.abs(v - h1 / k1) <= tol * Math.max(1, Math.abs(v))) return rat(h1, k1);
      r = 1 / (r - f);
    }
    return null;
  };
  if (!Number.isFinite(x)) return null;
  if (Math.abs(x) < tol) return [];
  const direct = tryRat(x);
  if (direct) return direct.length || Math.abs(x) < tol ? direct : null;
  const overPi = tryRat(x / Math.PI);
  return overPi && overPi.length ? mul(overPi, PI) : null;
}
