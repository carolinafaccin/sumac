// 32-bit signed integers in base 2, 8, 10 and 16.
import { fail } from './num.js';

export const BASES = { dec: 10, hex: 16, bin: 2, oct: 8 };
const LEVEL = { or: 1, xor: 1, xnor: 1, and: 2, '+': 3, '-': 3, '*': 4, '/': 4 };
const OPS = {
  or: (a, b) => a | b, xor: (a, b) => a ^ b, xnor: (a, b) => ~(a ^ b), and: (a, b) => a & b,
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : fail('math')),
};
const check = (v) => (v >= -(2n ** 31n) && v < 2n ** 31n ? v : fail('math', 'Outside the 32-bit range'));

export function evalBase(row, base, ans = 0n) {
  let i = 0;
  const radix = BigInt(BASES[base]);
  const digit = (t) => (typeof t !== 'string' ? -1 : /^\d$/.test(t) ? Number(t) : /^h[A-F]$/.test(t) ? t.charCodeAt(1) - 55 : -1);
  const primary = () => {
    const t = row[i];
    if (t === '-') { i++; return check(-primary()); }
    if (t === '(' || t === 'Not(' || t === 'Neg(') {
      i++;
      const v = expr(1);
      if (row[i] === ')') i++; else if (i < row.length) fail('syntax');
      return t === 'Not(' ? ~v : t === 'Neg(' ? check(-v) : v;
    }
    if (t === 'Ans') { i++; return ans; }
    if (digit(t) < 0) fail('syntax');
    let v = 0n;
    for (; digit(row[i]) >= 0; i++) {
      const d = BigInt(digit(row[i]));
      if (d >= radix) fail('syntax', `${row[i].replace('h', '')} is not a digit in this base`);
      v = v * radix + d;
      if (v >= 2n ** 32n) fail('math', 'Outside the 32-bit range');
    }
    return base === 'dec' ? check(v) : BigInt.asIntN(32, v); // two's complement
  };
  function expr(level) {
    let a = primary();
    while (LEVEL[row[i]] >= level) { const op = row[i++]; a = check(OPS[op](a, expr(LEVEL[op] + 1))); }
    return a;
  }
  const v = expr(1);
  return i < row.length ? fail('syntax') : v;
}
export function formatBase(v, base) {
  const s = (base === 'dec' ? v : BigInt.asUintN(32, v)).toString(BASES[base]).toUpperCase();
  return base === 'bin' && v < 0n ? s.padStart(32, '0') : s;
}
