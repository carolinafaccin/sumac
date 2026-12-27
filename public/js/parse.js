// Row of tokens and templates -> syntax tree.
import { TOKENS, isRef, parseRef } from './tokens.js';
import { fail } from './num.js';

const MUL = new Set(['*', '/', '÷R']);
const COMB = new Set(['P', 'C(n,r)', '∠']);
const POST = new Set(['pow', 'e10']);

class Parser {
  constructor(row) { this.row = row; this.i = 0; }
  get cur() { return this.row[this.i]; }
  kindAt(i = this.i) {
    const n = this.row[i];
    if (n === undefined) return 'end';
    if (typeof n !== 'string') return n.t;
    return isRef(n) ? 'ref' : TOKENS.get(n)?.kind;
  }
  error() { fail('syntax'); }

  statement() {
    if (!this.row.length) this.error();
    let node = this.sum();
    if (this.kindAt() === 'rel') {
      node = { k: 'rel', ops: [], args: [node] };
      while (this.kindAt() === 'rel') { node.ops.push(this.row[this.i++]); node.args.push(this.sum()); }
    }
    if (this.cur === '→') {
      if (this.kindAt(++this.i) !== 'var') this.error();
      node = { k: 'store', name: this.row[this.i++], arg: node };
    }
    if (this.i < this.row.length) this.error();
    return node;
  }
  binary(next, test) {
    let node = next();
    while (test(this.cur)) { const op = this.row[this.i++]; node = { k: 'bin', op, a: node, b: next() }; }
    return node;
  }
  sum() { return this.binary(() => this.product(), (t) => t === '+' || t === '-'); }
  product() { return this.binary(() => this.dotted(), (t) => MUL.has(t)); }
  dotted() { return this.binary(() => this.combined(), (t) => t === '·'); }
  combined() { return this.binary(() => this.implicit(), (t) => COMB.has(t)); }
  // Implied multiplication binds tighter than × and ÷, so 1÷2π is 1÷(2π).
  implicit() {
    let node = this.unary();
    while (this.startsOperand()) node = { k: 'bin', op: '*', a: node, b: this.postfix() };
    return node;
  }
  startsOperand() {
    const k = this.kindAt();
    return ['digit', 'open', 'const', 'var', 'mat', 'vec', 'fn', 'ref'].includes(k)
      || (typeof this.cur === 'object' && !POST.has(k));
  }
  unary() {
    if (this.cur === '-') { this.i++; return { k: 'neg', a: this.unary() }; }
    if (this.cur === '+') { this.i++; return this.unary(); }
    return this.postfix();
  }
  postfix() {
    let node = this.cur?.t === 'e10' ? { k: 'num', s: '1', rec: '' } : this.primary();
    for (;;) {
      const n = this.cur, k = this.kindAt();
      if (k === 'pow') { this.i++; node = { k: 'pow', a: node, b: sub(n.a[0]) }; }
      else if (k === 'e10') { this.i++; node = { k: 'e10', a: node, b: sub(n.a[0]) }; }
      else if (n === '°') { this.i++; node = this.sexagesimal(node); }
      else if (k === 'post' && n !== '′' && n !== '″') { this.i++; node = { k: 'post', op: n, a: node }; }
      else return node;
    }
  }
  sexagesimal(d) {
    const node = { k: 'dms', parts: [d] };
    for (const mark of ['′', '″']) {
      const start = this.i;
      if (this.kindAt() !== 'digit') break;
      const v = this.number();
      if (this.cur === mark) { this.i++; node.parts[mark === '′' ? 1 : 2] = v; } else this.i = start;
    }
    if (this.kindAt() === 'digit') this.error();
    return node;
  }
  number() {
    let s = '', rec = '';
    while (this.kindAt() === 'digit') s += this.row[this.i++];
    if (this.kindAt() === 'rec' && s.includes('.')) {
      rec = this.row[this.i++].a[0].join('');
      if (!/^\d+$/.test(rec)) this.error();
    }
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s) && !(rec && /^\d*\.\d*$/.test(s))) this.error();
    return { k: 'num', s, rec };
  }
  primary() {
    const n = this.cur, k = this.kindAt();
    if (k === 'digit') return this.number();
    if (typeof n === 'object') {
      if (POST.has(n.t) || n.t === 'rec') this.error();
      this.i++;
      return { k: n.t, args: n.a.map(sub) };
    }
    if (k === 'const' || k === 'var' || k === 'mat' || k === 'vec') { this.i++; return { k, name: n }; }
    if (k === 'ref') {
      this.i++;
      const from = parseRef(n);
      if (this.cur !== ':') return { k: 'ref', ...from };
      const to = this.kindAt(++this.i) === 'ref' ? parseRef(this.row[this.i++]) : this.error();
      return { k: 'range', from, to };
    }
    if (k === 'open' || k === 'fn') {
      this.i++;
      const args = [this.sum()];
      while (this.cur === ',') { this.i++; args.push(this.sum()); }
      // A closing parenthesis at the very end may be left out.
      if (this.cur === ')') this.i++; else if (this.i < this.row.length) this.error();
      if (k === 'fn') return { k: 'fn', name: n.slice(0, -1), args };
      return args.length === 1 ? args[0] : this.error();
    }
    return this.error();
  }
}
function sub(row) {
  const p = new Parser(row);
  if (!row.length) fail('syntax', 'Fill in the empty box');
  const node = p.sum();
  return p.i < row.length ? fail('syntax') : node;
}
export const parse = (row) => new Parser(row).statement();
export const usesVar = (node, name) => !!node && typeof node === 'object'
  && ((node.k === 'var' && node.name === name) || Object.values(node).some((v) => usesVar(v, name)));
