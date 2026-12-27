// Descriptive statistics, regressions and probability distributions.
import { fail } from './num.js';

const sum = (l) => l.reduce((a, b) => a + b, 0);

function quartile(sorted, total, q) {
  // Median of each half, leaving the middle value out when the count is odd.
  const at = (i) => { let k = 0; for (const [x, f] of sorted) { k += f; if (i < k) return x; } return sorted.at(-1)[0]; };
  const median = (from, n) => (n % 2 ? at(from + (n - 1) / 2) : (at(from + n / 2 - 1) + at(from + n / 2)) / 2);
  const half = Math.floor(total / 2);
  if (q === 2) return median(0, total);
  return total === 1 ? at(0) : median(q === 1 ? 0 : total - half, half);
}
function describe(v, f, s) {
  const n = sum(f), sx = sum(v.map((x, i) => x * f[i])), mean = sx / n;
  const dev = sum(v.map((x, i) => f[i] * (x - mean) ** 2));
  const out = [
    [`${s}̄`, 'Mean', mean], [`Σ${s}`, 'Sum', sx], [`Σ${s}²`, 'Sum of squares', sum(v.map((x, i) => x * x * f[i]))],
    [`σ²${s}`, 'Population variance', dev / n], [`σ${s}`, 'Population standard deviation', Math.sqrt(dev / n)],
  ];
  if (n > 1) out.push([`s²${s}`, 'Sample variance', dev / (n - 1)], [`s${s}`, 'Sample standard deviation', Math.sqrt(dev / (n - 1))]);
  return out;
}
// data: [{x, y, f}]
export function summary(data, two) {
  const d = data.filter((r) => r.f > 0);
  if (!d.length) fail('argument', 'Enter some data first');
  const x = d.map((r) => r.x), f = d.map((r) => r.f), n = sum(f);
  const out = [['n', 'Count', n], ...describe(x, f, 'x')];
  if (two) {
    const y = d.map((r) => r.y);
    const s = (g) => sum(d.map((r) => r.f * g(r)));
    out.push(...describe(y, f, 'y'), ['Σxy', 'Sum of products', s((r) => r.x * r.y)],
      ['min(x)', 'Smallest x', Math.min(...x)], ['max(x)', 'Largest x', Math.max(...x)],
      ['min(y)', 'Smallest y', Math.min(...y)], ['max(y)', 'Largest y', Math.max(...y)]);
  } else {
    out.push(['min', 'Minimum', Math.min(...x)]);
    if (f.every(Number.isInteger)) {
      const sorted = d.map((r) => [r.x, r.f]).sort((a, b) => a[0] - b[0]);
      out.push(['Q₁', 'First quartile', quartile(sorted, n, 1)], ['Med', 'Median', quartile(sorted, n, 2)], ['Q₃', 'Third quartile', quartile(sorted, n, 3)]);
    }
    out.push(['max', 'Maximum', Math.max(...x)]);
    const counts = new Map();
    d.forEach((r) => counts.set(r.x, (counts.get(r.x) || 0) + r.f));
    const top = Math.max(...counts.values()), modes = [...counts].filter(([, c]) => c === top).map(([v]) => v);
    if (modes.length < counts.size || counts.size === 1) modes.slice(0, 3).forEach((m) => out.push(['Mode', `Most frequent (${top}×)`, m]));
  }
  return out;
}

const id = (v) => v;
export const MODELS = {
  linear: { name: 'Linear', eq: 'y = a + bx', fx: id, fy: id, a: id, f: (a, b, x) => a + b * x, inv: (a, b, y) => (y - a) / b },
  quadratic: { name: 'Quadratic', eq: 'y = a + bx + cx²' },
  log: { name: 'Logarithmic', eq: 'y = a + b·ln(x)', fx: Math.log, fy: id, a: id, f: (a, b, x) => a + b * Math.log(x), inv: (a, b, y) => Math.exp((y - a) / b) },
  exp: { name: 'Exponential', eq: 'y = a·e^(bx)', fx: id, fy: Math.log, a: Math.exp, f: (a, b, x) => a * Math.exp(b * x), inv: (a, b, y) => Math.log(y / a) / b },
  abexp: { name: 'Exponential, base b', eq: 'y = a·b^x', fx: id, fy: Math.log, a: Math.exp, b: Math.exp, f: (a, b, x) => a * b ** x, inv: (a, b, y) => Math.log(y / a) / Math.log(b) },
  power: { name: 'Power', eq: 'y = a·x^b', fx: Math.log, fy: Math.log, a: Math.exp, f: (a, b, x) => a * x ** b, inv: (a, b, y) => (y / a) ** (1 / b) },
  inverse: { name: 'Inverse', eq: 'y = a + b/x', fx: (x) => 1 / x, fy: id, a: id, f: (a, b, x) => a + b / x, inv: (a, b, y) => b / (y - a) },
};
export function regression(data, type) {
  const d = data.filter((r) => r.f > 0), m = MODELS[type], n = sum(d.map((r) => r.f));
  if (new Set(d.map((r) => r.x)).size < (type === 'quadratic' ? 3 : 2)) fail('argument', 'Not enough different x values');
  if (type === 'quadratic') {
    // Centred on the mean for accuracy, then expanded back.
    const mx = sum(d.map((r) => r.f * r.x)) / n, s = (p, q) => sum(d.map((r) => r.f * (r.x - mx) ** p * r.y ** q));
    const A = [[s(0, 0), s(1, 0), s(2, 0), s(0, 1)], [s(1, 0), s(2, 0), s(3, 0), s(1, 1)], [s(2, 0), s(3, 0), s(4, 0), s(2, 1)]];
    for (let c = 0; c < 3; c++) {
      let p = c;
      for (let i = c; i < 3; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      [A[c], A[p]] = [A[p], A[c]];
      for (let i = 0; i < 3; i++) if (i !== c) { const k = A[i][c] / A[c][c]; for (let j = c; j < 4; j++) A[i][j] -= k * A[c][j]; }
    }
    const [u, v, w] = A.map((r, i) => r[3] / r[i]);
    const a = u - v * mx + w * mx * mx, b = v - 2 * w * mx, c = w;
    const my = s(0, 1) / n, f = (x) => a + b * x + c * x * x;
    const sse = sum(d.map((r) => r.f * (r.y - f(r.x)) ** 2)), sst = sum(d.map((r) => r.f * (r.y - my) ** 2));
    const inv = (y) => { const q = Math.sqrt(b * b - 4 * c * (a - y)); return Number.isNaN(q) ? [] : [(-b + q) / (2 * c), (-b - q) / (2 * c)]; };
    return { params: [['a', a], ['b', b], ['c', c], ['R²', sst ? 1 - sse / sst : 1]], predict: f, inverse: inv };
  }
  const X = d.map((r) => m.fx(r.x)), Y = d.map((r) => m.fy(r.y));
  if ([...X, ...Y].some((v) => !Number.isFinite(v))) fail('math', 'This model cannot use these values (it takes a logarithm or a reciprocal)');
  const mx = sum(X.map((v, i) => v * d[i].f)) / n, my = sum(Y.map((v, i) => v * d[i].f)) / n;
  const sxx = sum(X.map((v, i) => d[i].f * (v - mx) ** 2)), syy = sum(Y.map((v, i) => d[i].f * (v - my) ** 2));
  const sxy = sum(X.map((v, i) => d[i].f * (v - mx) * (Y[i] - my)));
  const slope = sxy / sxx, a = m.a(my - slope * mx), b = (m.b ?? id)(slope), r = syy ? sxy / Math.sqrt(sxx * syy) : 1;
  return { params: [['a', a], ['b', b], ['r', r], ['r²', r * r]], predict: (x) => m.f(a, b, x), inverse: (y) => [m.inv(a, b, y)] };
}

// ---- distributions ----
// Regularised incomplete gamma P(a, x) and its complement, by series or continued fraction.
function lgamma(z) {
  const g = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
  const x = z - 1, t = x + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(g.reduce((s, c, i) => s + c / (x + i + 1), 0.9999999999998099));
}
function gammaTail(a, x) { // [P, Q]
  if (x <= 0) return [0, 1];
  const k = Math.exp(a * Math.log(x) - x - lgamma(a));
  if (x < a + 1) {
    let t = 1 / a, s = t;
    for (let i = 1; i < 2000 && t > s * 1e-17; i++) { t *= x / (a + i); s += t; }
    return [s * k, 1 - s * k];
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 2000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = 1 / (an * d + b); c = b + an / c;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return [1 - h * k, h * k];
}
// Area of the standard normal curve to the right of z.
const upper = (z) => (z >= 0 ? gammaTail(0.5, (z * z) / 2)[1] / 2 : 1 - gammaTail(0.5, (z * z) / 2)[1] / 2);
const positive = (v) => (v > 0 ? v : fail('argument', 'The standard deviation must be positive'));
export const normalPdf = (x, mu, s) => Math.exp(-(((x - mu) / positive(s)) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI));
export function normalCdf(lo, hi, mu, s) {
  positive(s);
  if (lo > hi) fail('argument', 'The lower limit is above the upper one');
  const a = (lo - mu) / s, b = (hi - mu) / s;
  return a > 0 ? upper(a) - upper(b) : b < 0 ? upper(-b) - upper(-a) : 1 - upper(b) - upper(-a);
}
export function normalInv(area, mu, s) {
  positive(s);
  if (!(area > 0 && area < 1)) fail('argument', 'The area must be between 0 and 1');
  if (area === 0.5) return mu;
  const tail = Math.min(area, 1 - area);
  let lo = 0, hi = 40;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (upper(m) > tail) lo = m; else hi = m; }
  return mu + s * (area < 0.5 ? -lo : lo);
}
const whole = (v) => (Number.isInteger(v) && v >= 0 ? v : fail('argument', 'Counts must be whole numbers, zero or more'));
export function binomialPdf(k, n, p) {
  whole(k); whole(n);
  if (p < 0 || p > 1) fail('argument', 'The probability must be between 0 and 1');
  if (k > n) return 0;
  if (p === 0 || p === 1) return +(k === n * p);
  if (n > 1000) return Math.exp(lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log1p(-p));
  let r = 1, left = n - k; // interleaved so that nothing overflows or underflows early
  for (let i = 1; i <= k; i++) { r *= ((n - k + i) / i) * p; while (r > 1 && left) { r *= 1 - p; left--; } }
  return r * (1 - p) ** left;
}
export function poissonPdf(k, l) {
  whole(k);
  if (l < 0) fail('argument', 'The mean cannot be negative');
  return l === 0 ? +(k === 0) : Math.exp(k * Math.log(l) - l - (k > 20 ? lgamma(k + 1) : Math.log(Array.from({ length: k }, (_, i) => i + 1).reduce((a, b) => a * b, 1))));
}
const cumulative = (f) => (k, ...a) => {
  if (whole(k) > 1e6) fail('argument');
  let s = 0;
  for (let i = 0; i <= k; i++) s += f(i, ...a);
  return Math.min(1, s);
};
export const binomialCdf = cumulative(binomialPdf);
export const poissonCdf = cumulative(poissonPdf);
