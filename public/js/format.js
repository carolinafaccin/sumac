// Values -> rows, the same structure the editor uses, so results can be drawn and reused as input.
import * as X from './exact.js';

export const DEFAULTS = { angle: 'deg', result: 'exact', number: 'norm1', digits: 4, mixed: false, polar: false, comma: false, group: true, theme: 'auto', haptics: true };

const chars = (s) => [...String(s).replace('-', '−')].map((c) => (c === '−' ? '-' : c));
const e10 = (exp) => ({ t: 'e10', a: [chars(exp)] });
const trim = (s) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);

function sci(x, digits, keep) {
  const [m, e] = x.toExponential(digits - 1).split('e');
  return [...chars(keep ? m : trim(m)), e10(Number(e))];
}
export function decimalRow(x, s = DEFAULTS) {
  if (x === 0 && s.number.startsWith('norm')) return ['0'];
  const mag = Math.abs(x);
  if (s.number === 'sci') return sci(x, s.digits || 10, true);
  if (s.number === 'fix') return mag >= 1e10 ? sci(x, 10) : chars(Number(x.toPrecision(15)).toFixed(s.digits));
  const r = Number(x.toPrecision(10)), low = s.number === 'norm2' ? 1e-9 : 1e-2;
  if (Math.abs(r) >= 1e10 || mag < low) return sci(x, 10);
  return chars(trim(r.toFixed(Math.max(0, 9 - Math.floor(Math.log10(mag))))));
}
export function engRow(x, shift = 0) {
  if (x === 0) return ['0'];
  const r = Number(x.toPrecision(10));
  const exp = Math.floor(Math.floor(Math.log10(Math.abs(r)) + 1e-12) / 3) * 3 + shift * 3;
  return [...chars(trim((r / 10 ** exp).toPrecision(10))), e10(exp)];
}

const digitsIn = (row) => row.reduce((n, c) => n + (typeof c === 'string' ? 1 : c.a.reduce((m, r) => m + digitsIn(r), 0)), 0);

// Exact form as a row, or null when it is an integer too long or a form with no textbook notation.
export function exactRow(e, mixed = false) {
  if (!e) return null;
  if (!e.length) return ['0'];
  if (e.some((t) => t.k < 0 || t.k > 2)) return null;
  const den = e.reduce((d, t) => (d / X.bgcd(d, t.q)) * t.q, 1n);
  if (mixed && den > 1n && X.isRational(e)) {
    const [p, q] = X.ratio(e), abs = p < 0n ? -p : p;
    if (abs > q) {
      const row = [...(p < 0n ? ['-'] : []), { t: 'mixed', a: [chars(abs / q), chars(abs % q), chars(q)] }];
      return digitsIn(row) > 10 ? null : row;
    }
  }
  const single = e.length === 1;
  const row = [];
  // Positive terms first, so that √6−√2 does not read −√2+√6.
  [...e].sort((a, b) => (a.p < 0n) - (b.p < 0n)).forEach((t, i) => {
    const c = (t.p * den) / t.q, abs = c < 0n ? -c : c;
    if (c < 0n && !single) row.push('-'); else if (i) row.push('+');
    const plain = t.n === 1 && t.k === 0;
    if (abs !== 1n || plain) row.push(...chars(abs));
    if (t.n !== 1) row.push({ t: 'sqrt', a: [chars(t.n)] });
    if (t.k) row.push('π');
    if (t.k === 2) row.push({ t: 'pow', a: [['2']] });
  });
  const body = den > 1n ? [{ t: 'frac', a: [row, chars(den)] }] : row;
  if (single && e[0].p < 0n) body.unshift('-');
  return digitsIn(body) > 11 ? null : body;
}

export function sexagesimalRow(x) {
  let total = Math.round(Math.abs(x) * 360000); // hundredths of a second
  if (total > 1e13) return null;
  const s = (total % 6000) / 100;
  total = Math.floor(total / 6000);
  return [...(x < 0 ? ['-'] : []), ...chars(Math.floor(total / 60)), '°', ...chars(total % 60), '′', ...chars(s), '″'];
}
export function factorRow(x) {
  if (!Number.isInteger(x) || x < 2 || x >= 1e10) return null;
  const row = [];
  for (let d = 2; x > 1; d += d === 2 ? 1 : 2) {
    if (d * d > x) d = x;
    let c = 0;
    while (x % d === 0) { x /= d; c++; }
    if (!c) continue;
    if (row.length) row.push('*');
    row.push(...chars(d));
    if (c > 1) row.push({ t: 'pow', a: [chars(c)] });
  }
  return row;
}
export function recurringRow(e) {
  if (!X.isRational(e)) return null;
  let [p, q] = X.ratio(e);
  const sign = p < 0n;
  if (sign) p = -p;
  const whole = p / q, seen = new Map();
  let r = p % q, digits = '';
  if (!r) return null;
  while (r && !seen.has(r)) {
    if (digits.length > 40) return null;
    seen.set(r, digits.length);
    r *= 10n;
    digits += r / q;
    r %= q;
  }
  if (!r) return null; // terminates: the decimal form already shows it
  const at = seen.get(r);
  return [...(sign ? ['-'] : []), ...chars(whole), '.', ...digits.slice(0, at), { t: 'rec', a: [chars(digits.slice(at))] }];
}

export function realRow(r, s = DEFAULTS, form = s.result) {
  if (form === 'exact' && s.number.startsWith('norm')) {
    const row = exactRow(r.e, s.mixed);
    if (row && !(X.isInteger(r.e) && Math.abs(r.x) >= 1e10)) return row;
  }
  return decimalRow(r.x, s);
}
const ZERO = { x: 0, e: [] };
export function complexRow(v, s, form, angleOf, absOf) {
  if (s.polar && angleOf) return [...realRow(absOf(v), s, form), '∠', ...realRow(angleOf(v, s.angle), s, form)];
  const re = realRow(v.re, s, form), im = realRow({ x: Math.abs(v.im.x), e: v.im.x < 0 ? X.neg(v.im.e) : v.im.e }, s, form);
  const coef = im.length === 1 && im[0] === '1' ? [] : im;
  const sign = v.im.x < 0 ? ['-'] : v.re.x === 0 ? [] : ['+'];
  return [...(v.re.x === 0 ? [] : re), ...sign, ...coef, 'i'];
}

// Every way a result can be written: [{id, name, row}].
export function forms(v, s, { carg, cabs }) {
  if (v.t !== 'n') return [];
  const out = [], plain = { ...s, number: s.number === 'norm2' ? 'norm2' : 'norm1' };
  const put = (id, name, row) => { if (row && !out.some((o) => JSON.stringify(o.row) === JSON.stringify(row))) out.push({ id, name, row }); };
  if (v.im) {
    for (const polar of [false, true]) {
      const name = polar ? 'Polar' : 'Rectangular';
      put(`exact-${name}`, name, complexRow(v, { ...plain, polar }, 'exact', carg, cabs));
      put(`dec-${name}`, `${name}, decimal`, complexRow(v, { ...plain, polar }, 'decimal', carg, cabs));
    }
    return out;
  }
  const { x, e } = v.re;
  put('exact', 'Exact', exactRow(e, false));
  put('mixed', 'Mixed fraction', exactRow(e, true));
  put('decimal', 'Decimal', decimalRow(x, plain));
  put('recurring', 'Recurring decimal', recurringRow(e));
  put('factors', 'Prime factors', factorRow(x));
  put('eng', 'Engineering', engRow(x));
  put('sci', 'Scientific', sci(x, 10));
  put('dms', 'Degrees, minutes, seconds', sexagesimalRow(x));
  return out;
}
