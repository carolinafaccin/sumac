// The calculation screen, shared by Calculate, Complex, Matrix and Vector.
import { evaluate } from '../evaluate.js';
import { forms } from '../format.js';
import { carg, cabs, vec, mat } from '../num.js';
import { kind } from '../tokens.js';
import * as U from '../ui.js';

const { h, state } = U;
const LIMIT = 50;

function drawValue(v, form) {
  if (v.t === 'b') return h('strong', {}, v.v ? 'True' : 'False');
  if (v.t === 'p') return h('span', { class: 'pairs' }, v.items.map((i) => h('span', {}, h('small', {}, i.label), U.drawNumber(i.value, form))));
  if (v.t === 'm' || v.t === 'v') {
    const rows = v.t === 'm' ? v.rows : [v.items];
    return h('span', { class: 'matrix' }, h('table', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, U.drawReal(c, form)))))));
  }
  return U.drawNumber(v, form);
}
const firstNumber = (v) => (v.t === 'n' ? v : v.t === 'p' ? v.items[0].value : null);

export function calculator(id, { hint, extra = () => ({}), top = null, keep = () => {} }) {
  return (screen) => {
    const mem = U.store(id, { history: [], input: [] });
    const log = h('div', { class: 'log', 'aria-live': 'polite' }), error = h('div');
    let recall = -1;
    const input = new U.Field({ row: mem.input, label: 'Expression', class: 'main', placeholder: '0', onchange(r) { mem.input = r; error.replaceChildren(); } });

    function entry(item) {
      const answer = h('button', { class: 'answer', 'aria-label': 'Use this result', onclick: () => {
        if (item.row) { input.editor.insertRow(item.row.length > 1 && !item.row.every((t) => kind(t) === 'digit') ? ['(', ...item.row, ')'] : item.row); input.changed(); }
      } });
      if (item.row) answer.append(U.draw(item.row)); else answer.append(drawValue(item.value, item.form));
      return h('div', { class: 'entry' },
        h('button', { class: 'asked', 'aria-label': 'Edit this expression', onclick: () => input.set(item.input) }, U.draw(item.input)), answer);
    }
    const drawLog = () => {
      log.replaceChildren(...(mem.history.length ? mem.history.map(entry) : [U.note(hint)]));
      screen.scrollTop = screen.scrollHeight;
    };
    input.onenter = () => {
      const row = input.row.length ? input.row : mem.history.at(-1)?.input;
      if (!row) return;
      try {
        const value = evaluate(row, U.context(extra()));
        const n = firstNumber(value);
        if (n) { state.preAns = state.ans; state.ans = n; }
        if (value.t === 'p' && value.items[0].label !== 'Quotient') [state.vars.x, state.vars.y] = value.items.map((i) => i.value);
        keep(value);
        mem.history = [...mem.history, { input: structuredClone(row), value, row: value.t === 'n' ? U.valueRow(value) : null }].slice(-LIMIT);
        recall = -1;
        input.set([]);
        drawLog();
        U.save();
      } catch (e) { error.replaceChildren(U.errorBox(e)); error.scrollIntoView({ block: 'nearest' }); }
    };
    screen.append(...(top ? [top(screen)] : []), log, input.el, error);
    drawLog();
    input.activate();
    return {
      // An operator typed on an empty line continues from the last answer.
      before(token) {
        const continues = ['op', 'post'].includes(kind(token)) || ['pow', 'e10'].includes(token?.t) || token === '→';
        if (input.editor.empty && mem.history.length && token !== '-' && continues && state.ans) input.editor.insert('Ans');
      },
      up() { if (mem.history.length) { recall = Math.min(recall + 1, mem.history.length - 1); input.set(mem.history.at(-1 - recall).input); } },
      down() { recall = Math.max(recall - 1, -1); input.set(recall < 0 ? [] : mem.history.at(-1 - recall).input); },
      clear() {
        if (input.editor.empty && mem.history.length) { mem.history = []; drawLog(); U.save(); }
        input.set([]);
      },
      format() {
        if (!input.editor.empty) input.onenter();
        const last = mem.history.at(-1);
        if (!last || !input.editor.empty) return;
        const list = forms(last.value, state.settings, { carg, cabs });
        U.openSheet('Show the result as', list.length ? list.map((f) => h('button', { class: 'option', onclick: () => {
          last.row = f.row; drawLog(); U.save(); U.closeSheet();
        } }, h('small', {}, f.name), U.draw(f.row))) : U.note('This result has a single form.'));
      },
    };
  };
}

// Editor for the stored matrices or vectors.
function memories(id, names, isMatrix) {
  const mem = U.store(id, { sizes: {}, cells: {} });
  const max = isMatrix ? 4 : 3;
  const values = () => Object.fromEntries(names.filter((n) => mem.cells[n]).map((n) => {
    const [r, c] = mem.sizes[n];
    const rows = Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => U.evalReal(mem.cells[n][i]?.[j] || [])));
    return [n, isMatrix ? mat(rows) : vec(rows[0])];
  }));
  const top = (screen) => h('div', { class: 'choices', role: 'group', 'aria-label': 'Edit' }, names.map((n) => h('button', { onclick: () => edit(screen, n) }, `Edit ${n}`)));
  function edit(screen, name) {
    const size = (mem.sizes[name] ??= isMatrix ? [2, 2] : [1, 3]);
    const cells = (mem.cells[name] ??= []);
    const body = h('div');
    const paint = () => {
      const fields = [];
      const table = h('table', { class: 'grid' }, Array.from({ length: size[0] }, (_, i) => h('tr', {}, Array.from({ length: size[1] }, (_, j) => {
        const f = new U.Field({ row: cells[i]?.[j], label: `Row ${i + 1}, column ${j + 1}`, placeholder: '0', onchange: (r) => { (cells[i] ??= [])[j] = r; U.save(); } });
        fields.push(f);
        return h('td', {}, f.el);
      }))));
      U.chain(fields, () => reopen());
      body.replaceChildren(table);
      fields[0].activate();
    };
    const sizeChoice = (axis, text, low) => h('div', { class: 'line' }, h('span', {}, text), U.choices(text, Array.from({ length: max - low + 1 }, (_, i) => [i + low, String(i + low)]), size[axis], (v) => { size[axis] = v; paint(); }));
    screen.replaceChildren(h('h2', {}, name), ...(isMatrix ? [sizeChoice(0, 'Rows', 1), sizeChoice(1, 'Columns', 1)] : [sizeChoice(1, 'Dimension', 2)]), body, U.action('Done', () => reopen()));
    paint();
  }
  return { values, top };
}
let reopen = () => {};
export const onReopen = (f) => { reopen = f; };

const matrices = memories('matrixCells', ['MatA', 'MatB', 'MatC', 'MatD'], true);
const vectors = memories('vectorCells', ['VctA', 'VctB', 'VctC', 'VctD'], false);
const last = U.store('lastResult', { MatAns: null, VctAns: null });
const withAns = (values, name) => (last[name] ? { ...values, [name]: last[name] } : values);

export default {
  calculate: { name: 'Calculate', about: 'Everyday and advanced calculations', mount: calculator('calculate', { hint: 'Type an expression and press =. Tap an earlier result to reuse it.' }) },
  complex: { name: 'Complex', about: 'Numbers with an imaginary part', tab: 'complex', mount: calculator('complex', { hint: 'Write complex numbers as 3+4i or 5∠30.', extra: () => ({ complex: true }) }) },
  matrix: { name: 'Matrix', about: 'Up to 4 × 4', tab: 'matrix', mount: calculator('matrix', {
    hint: 'Fill in a matrix above, then calculate with it, such as det(MatA).', top: matrices.top,
    extra: () => ({ mats: withAns(matrices.values(), 'MatAns') }), keep: (v) => { if (v.t === 'm') last.MatAns = v; },
  }) },
  vector: { name: 'Vector', about: 'Two or three dimensions', tab: 'vector', mount: calculator('vector', {
    hint: 'Fill in a vector above, then calculate with it. VctA×VctB is the cross product.', top: vectors.top,
    extra: () => ({ vecs: withAns(vectors.values(), 'VctAns') }), keep: (v) => { if (v.t === 'v') last.VctAns = v; },
  }) },
};
