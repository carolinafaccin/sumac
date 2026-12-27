// Spreadsheet: 5 columns by 45 rows. Every cell holds an expression.
import { evaluate } from '../evaluate.js';
import { asReal, fail, real } from '../num.js';
import { isRef, kind, makeRef, parseRef } from '../tokens.js';
import * as U from '../ui.js';

const { h } = U;
export const COLS = 5, ROWS = 45;
const key = (r, c) => `${String.fromCharCode(65 + c)}${r + 1}`;

// Values of all cells: name -> real or error. Cells are worked out on demand, once each.
export function compute(cells, ctx) {
  const done = new Map(), busy = new Set();
  const value = (r, c) => {
    const k = key(r, c);
    if (done.has(k)) { const v = done.get(k); if (v instanceof Error) throw v; return v; }
    if (busy.has(k)) fail('math', 'These cells refer to each other in a loop');
    busy.add(k);
    try {
      const v = asReal(evaluate(cells[k], { ...ctx, cell, range }));
      done.set(k, v);
      return v;
    } catch (e) { done.set(k, e); throw e; } finally { busy.delete(k); }
  };
  const cell = (r, c) => ({ t: 'n', re: r < ROWS && c < COLS ? (cells[key(r, c)]?.length ? value(r, c) : real(0, [])) : fail('argument'), im: null });
  const range = (a, b) => {
    const out = [];
    for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) if (cells[key(r, c)]?.length) out.push(value(r, c));
    return out;
  };
  for (const k of Object.keys(cells)) if (cells[k]?.length) { const { r, c } = parseRef(`@${k}`); try { value(r, c); } catch { /* kept in done */ } }
  return done;
}
// Copy of an expression moved by (dr, dc); references with $ stay put.
export function shift(row, dr, dc) {
  return row.map((n) => {
    if (typeof n === 'object') return { ...n, a: n.a.map((r) => shift(r, dr, dc)) };
    if (!isRef(n)) return n;
    const p = parseRef(n), r = p.absR ? p.r : p.r + dr, c = p.absC ? p.c : p.c + dc;
    return r < 0 || c < 0 || r >= ROWS || c >= COLS ? fail('argument', 'The copied formula would point outside the sheet') : makeRef({ ...p, r, c });
  });
}

function mount(screen) {
  const mem = U.store('sheet', { cells: {}, r: 0, c: 0 });
  let clip = null, picking = false;
  const name = h('b', { class: 'cell-name' }), info = h('div'), buttons = new Map();
  const field = new U.Field({ label: 'Cell contents', placeholder: 'number or formula', onchange(r) { mem.cells[key(mem.r, mem.c)] = r; } });
  const refresh = () => {
    const values = compute(mem.cells, U.context());
    for (const [k, b] of buttons) {
      const v = values.get(k);
      b.replaceChildren(...(v instanceof Error ? ['Error'] : v ? [U.drawReal(v, 'decimal')] : []));
      b.classList.toggle('selected', k === key(mem.r, mem.c));
    }
    const v = values.get(key(mem.r, mem.c));
    info.replaceChildren(...(v instanceof Error ? [U.errorBox(v)] : []));
    U.save();
  };
  const select = (r, c) => {
    mem.r = Math.max(0, Math.min(ROWS - 1, r)); mem.c = Math.max(0, Math.min(COLS - 1, c));
    const k = key(mem.r, mem.c);
    name.textContent = k;
    field.editor.set(mem.cells[k] || []);
    field.activate(true);
    refresh();
    buttons.get(k).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const wantsRef = () => {
    if (picking) return true;
    const t = field.editor.here[field.editor.caret.i - 1];
    return ['op', 'open', 'fn', 'comma', 'colon'].includes(kind(t));
  };
  const tap = (r, c) => {
    if (!wantsRef() || (r === mem.r && c === mem.c)) return select(r, c);
    picking = false;
    field.editor.insert(makeRef({ r, c }));
    field.changed();
    return undefined;
  };
  field.onenter = () => select(mem.r + 1, mem.c);
  const table = h('table', { class: 'cells' }, h('tr', {}, h('th'), Array.from({ length: COLS }, (_, c) => h('th', {}, String.fromCharCode(65 + c)))),
    Array.from({ length: ROWS }, (_, r) => h('tr', {}, h('th', {}, String(r + 1)), Array.from({ length: COLS }, (_, c) => {
      const b = h('button', { 'aria-label': `Cell ${key(r, c)}`, onclick: () => tap(r, c) });
      buttons.set(key(r, c), b);
      return h('td', {}, b);
    }))));
  const put = (r, c, row, from) => { mem.cells[key(r, c)] = shift(row, r - from.r, c - from.c); };
  const guard = (f) => () => { try { f(); } catch (e) { info.replaceChildren(U.errorBox(e)); } };
  const fill = (dr, dc) => guard(() => {
    const { r, c } = mem;
    if (r + dr >= ROWS || c + dc >= COLS) return;
    put(r + dr, c + dc, field.row, { r, c });
    select(r + dr, c + dc);
  });
  screen.append(h('div', { class: 'bar' }, name, field.el, U.action('Clear all', () => { if (confirm('Clear every cell of the sheet?')) { mem.cells = {}; select(0, 0); } })), info, h('div', { class: 'scroller' }, table));
  select(mem.r, mem.c);
  return {
    commands: {
      pick() { picking = true; info.replaceChildren(U.note('Tap the cell to insert.')); },
      absolute() {
        const e = field.editor, i = e.caret.i - 1, t = e.here[i];
        if (!isRef(t)) return;
        const p = parseRef(t), next = [[0, 0], [1, 1], [0, 1], [1, 0]], at = next.findIndex(([a, b]) => !!a === p.absC && !!b === p.absR);
        const [absC, absR] = next[(at + 1) % 4];
        e.here[i] = makeRef({ ...p, absC, absR });
        field.changed();
      },
      copy() { clip = { row: structuredClone(field.row), r: mem.r, c: mem.c }; info.replaceChildren(U.note(`Copied ${key(mem.r, mem.c)}.`)); },
      paste: guard(() => { if (clip) { put(mem.r, mem.c, clip.row, clip); select(mem.r, mem.c); } }),
      'fill-down': fill(1, 0), 'fill-right': fill(0, 1),
    },
    up() { select(mem.r - 1, mem.c); }, down() { select(mem.r + 1, mem.c); },
  };
}
export default { sheet: { name: 'Spreadsheet', about: '5 columns, 45 rows', tab: 'sheet', mount } };
