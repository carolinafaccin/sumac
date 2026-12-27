// Numerical integration, differentiation and root finding on plain functions number -> number.
import { fail } from './num.js';

const XK = [0.991455371120812639206854697526329, 0.949107912342758524526189684047851, 0.864864423359769072789712788640926, 0.741531185599394439863864773280788, 0.58608723546769113029414169183879, 0.405845151377397166906606412076961, 0.207784955007898467600689403773245, 0];
const WK = [0.02293532201052922496373200805897, 0.063092092629978553290700663189204, 0.104790010322250183839876322541518, 0.140653259715525918745189590510238, 0.16900472663926790282829543337, 0.190350578064785409913256402421014, 0.204432940075298892414161999234649, 0.209482141084727828012999174891714];
const WG = [0.129484966168869693270611432679082, 0.27970539148927666790146777142378, 0.381830050505118944950369775488975, 0.417959183673469387755102040816327];
WK[4] = 0.169004726639267902826583426598550;

function gk15(f, a, b) {
  const c = (a + b) / 2, h = (b - a) / 2;
  const fc = f(c);
  let k = WK[7] * fc, g = WG[3] * fc;
  for (let i = 0; i < 7; i++) {
    const s = f(c - h * XK[i]) + f(c + h * XK[i]);
    k += WK[i] * s;
    if (i % 2) g += WG[(i - 1) / 2] * s;
  }
  return { a, b, v: k * h, err: Math.abs((k - g) * h) };
}
// Double-exponential rule: handles integrable singularities at the ends.
function tanhSinh(f, a, b) {
  const c = (b - a) / 2;
  let prev = NaN;
  for (let level = 3; level <= 8; level++) {
    const h = 2 ** -level;
    let s = 0;
    for (let j = -Math.ceil(4 / h); j <= 4 / h; j++) {
      const u = (Math.PI / 2) * Math.sinh(j * h), q = Math.exp(-2 * Math.abs(u));
      const gap = (2 * q) / (1 + q) * c; // distance to the nearer end
      const w = ((Math.PI / 2) * Math.cosh(j * h) * 4 * q) / (1 + q) ** 2;
      const x = u < 0 ? a + gap : b - gap;
      if (w < 1e-300 || x === a || x === b) continue;
      s += w * f(x);
    }
    s *= h * c;
    if (Math.abs(s - prev) <= 1e-10 * Math.max(1e-10, Math.abs(s))) return s;
    prev = s;
  }
  return fail('converge');
}
export function integrate(f, a, b) {
  if (a === b) return 0;
  const parts = [gk15(f, a, b)];
  for (let n = 0; n < 300; n++) {
    let total = 0, err = 0, size = 0, worst = 0;
    parts.forEach((p, i) => { total += p.v; err += p.err; size += Math.abs(p.v); if (p.err > parts[worst].err) worst = i; });
    if (err <= 1e-13 * size || err < 1e-60) return total;
    const p = parts[worst], m = (p.a + p.b) / 2;
    if (m === p.a || m === p.b) break;
    parts.splice(worst, 1, gk15(f, p.a, m), gk15(f, m, p.b));
  }
  const total = parts.reduce((s, p) => s + p.v, 0), err = parts.reduce((s, p) => s + p.err, 0);
  return err <= 1e-10 * Math.abs(total) || err < 1e-13 ? total : tanhSinh(f, a, b);
}

// Ridders' method: central differences extrapolated to a zero step.
export function derivative(f, x) {
  f(x);
  let best = NaN, bestErr = Infinity;
  for (let start = 0.1 * Math.max(1, Math.abs(x)), tries = 0; tries < 8; tries++, start /= 8) {
    try {
      let prev = [];
      for (let i = 0, h = start; i < 10; i++, h /= 1.6) {
        const row = [(f(x + h) - f(x - h)) / (2 * h)];
        for (let j = 1, fac = 2.56; j <= i; j++, fac *= 2.56) {
          row[j] = (row[j - 1] * fac - prev[j - 1]) / (fac - 1);
          const err = Math.max(Math.abs(row[j] - row[j - 1]), Math.abs(row[j] - prev[j - 1]));
          if (err < bestErr) { bestErr = err; best = row[j]; }
        }
        prev = row;
      }
    } catch { /* outside the domain: try a smaller step */ }
    if (bestErr <= 1e-9 * Math.max(1e-3, Math.abs(best))) return best;
  }
  return bestErr <= 1e-5 * Math.max(1, Math.abs(best)) ? best : fail('math');
}

// Root of f near a starting value: Newton steps, then a search for a sign change.
export function solve(f, start) {
  const safe = (x) => { try { return f(x); } catch { return NaN; } };
  let x = start;
  for (let i = 0; i < 80; i++) {
    const y = safe(x);
    if (y === 0) return x;
    const h = 1e-6 * Math.max(1, Math.abs(x));
    const d = (safe(x + h) - safe(x - h)) / (2 * h);
    const next = x - y / d;
    if (!Number.isFinite(next)) break;
    if (Math.abs(next - x) <= 1e-15 * Math.max(1, Math.abs(next))) { x = next; break; }
    x = next;
  }
  const scale = Math.max(Math.abs(safe(x + 1)), Math.abs(safe(x - 1)), 1e-6);
  if (Math.abs(safe(x)) <= 1e-10 * scale) return x;
  for (let w = 0.05; w < 1e7; w *= 1.5) {
    for (const [a, b] of [[start + w / 1.5, start + w], [start - w, start - w / 1.5], [start - 0.05, start + 0.05]]) {
      let lo = a, hi = b, fl = safe(lo);
      const fh = safe(hi);
      if (!(fl * fh <= 0)) continue;
      for (let i = 0; i < 200 && hi - lo > 1e-15 * Math.max(1e-10, Math.abs(lo)); i++) {
        const m = (lo + hi) / 2, fm = safe(m);
        if (m === lo || m === hi) break;
        if (fl * fm <= 0) hi = m; else { lo = m; fl = fm; }
      }
      const r = (lo + hi) / 2;
      if (Math.abs(safe(r)) <= 1e-6 * Math.max(Math.abs(fh), Math.abs(safe(a)), 1e-6)) return r; // not a pole
    }
  }
  return fail('converge');
}
