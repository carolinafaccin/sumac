// Editing a row with a caret. No DOM here: the caret is {path, i}, where path is a list of
// [index, argument] steps down through templates and i is a position in the row reached.
import { TEMPLATES, kind, isRef } from './tokens.js';

const ORDER = (t) => Array.from({ length: TEMPLATES[t] }, (_, i) => i);
// Vertical neighbours of each argument: [above, below].
const VERTICAL = {
  frac: [[null, 1], [0, null]], mixed: [[null, null], [null, 2], [1, null]],
  integ: [[1, null], [null, 0], [1, 0]], sum: [[1, null], [null, 0], [1, 0]], prod: [[1, null], [null, 0], [1, 0]],
  root: [[null, 1], [0, null]], logb: [[1, null], [null, 0]], deriv: [[null, 1], [0, null]],
};

export class Editor {
  constructor(row = []) { this.set(row); }
  set(row) { this.row = structuredClone(row); this.end(); }
  end() { this.caret = { path: [], i: this.row.length }; }
  home() { this.caret = { path: [], i: 0 }; }
  get empty() { return this.row.length === 0; }
  at(path) { return path.reduce((row, [i, a]) => row[i].a[a], this.row); }
  get here() { return this.at(this.caret.path); }
  go(path, i) { this.caret = { path: path.map((p) => [...p]), i }; }

  insert(token) { this.here.splice(this.caret.i++, 0, token); }
  insertRow(row) { row.forEach((t) => this.insert(structuredClone(t))); }

  // Start of the operand that ends at the caret, for building a fraction around it.
  operandStart() {
    const row = this.here;
    let i = this.caret.i;
    const paren = (j) => {
      for (let depth = 0; j >= 0; j--) {
        const k = kind(row[j]);
        if (k === 'close') depth++;
        else if ((k === 'open' || k === 'fn') && --depth === 0) return j;
      }
      return -1;
    };
    while (i > 0) {
      const n = row[i - 1], k = kind(n);
      if (k === 'close') { const j = paren(i - 1); if (j < 0) break; i = j; }
      else if (['digit', 'const', 'var', 'post', 'mat', 'vec'].includes(k) || isRef(n) || (typeof n === 'object' && n.t !== 'integ')) i--;
      else break;
    }
    return i;
  }
  template(t, fill = []) {
    const node = { t, a: ORDER(t).map((i) => [...(fill[i] ?? [])]) };
    const row = this.here, { path, i } = this.caret;
    if (t === 'frac' && !fill.length) {
      const s = this.operandStart();
      if (s < i) {
        node.a[0] = row.splice(s, i - s);
        row.splice(s, 0, node);
        return this.go([...path, [s, 1]], 0);
      }
    }
    row.splice(i, 0, node);
    const empty = node.a.findIndex((a) => !a.length);
    return empty < 0 ? this.go(path, i + 1) : this.go([...path, [i, empty]], 0);
  }

  backspace() {
    const { path, i } = this.caret, row = this.here;
    if (i > 0) {
      const n = row[i - 1];
      if (typeof n === 'string' || n.a.every((a) => !a.length)) { row.splice(i - 1, 1); this.caret.i--; return; }
      const last = n.a.length - 1;
      this.go([...path, [i - 1, last]], n.a[last].length);
      return;
    }
    if (!path.length) return;
    const up = path.slice(0, -1), [j, arg] = path.at(-1), parent = this.at(up), node = parent[j];
    if (arg > 0 && node.a.some((a) => a.length)) return void this.go([...up, [j, arg - 1]], node.a[arg - 1].length);
    parent.splice(j, 1, ...node.a.flat()); // the first box: remove the template, keep what it holds
    this.go(up, j);
  }

  left() {
    const { path, i } = this.caret;
    if (i > 0) {
      const n = this.here[i - 1];
      if (typeof n === 'string') this.caret.i--;
      else this.go([...path, [i - 1, n.a.length - 1]], n.a.at(-1).length);
      return true;
    }
    if (!path.length) return false;
    const up = path.slice(0, -1), [j, arg] = path.at(-1);
    if (arg > 0) this.go([...up, [j, arg - 1]], this.at(up)[j].a[arg - 1].length); else this.go(up, j);
    return true;
  }
  right() {
    const { path, i } = this.caret, row = this.here;
    if (i < row.length) {
      if (typeof row[i] === 'string') this.caret.i++; else this.go([...path, [i, 0]], 0);
      return true;
    }
    if (!path.length) return false;
    const up = path.slice(0, -1), [j, arg] = path.at(-1);
    if (arg + 1 < this.at(up)[j].a.length) this.go([...up, [j, arg + 1]], 0); else this.go(up, j + 1);
    return true;
  }
  vertical(dir) { // -1 up, 1 down
    const { path, i } = this.caret;
    for (let d = path.length - 1; d >= 0; d--) {
      const up = path.slice(0, d), [j, arg] = path[d], node = this.at(up)[j];
      const to = VERTICAL[node.t]?.[arg]?.[dir < 0 ? 0 : 1];
      if (to !== null && to !== undefined) { this.go([...up, [j, to]], Math.min(i, node.a[to].length)); return true; }
    }
    return false;
  }
}
