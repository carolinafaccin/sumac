// Equation, Inequality, Ratio and Table.
import { solve } from '../calculus.js';
import { asFunction } from '../evaluate.js';
import { fail, F, rmul, rdiv } from '../num.js';
import { inequality, linearSystem, polynomialRoots, vertex } from '../solvers.js';
import { VARS } from '../tokens.js';
import * as U from '../ui.js';

const { h, state } = U;
const POWER = ['', 'x', 'x²', 'x³', 'x⁴'];

// Coefficient fields for a polynomial, highest degree first.
function coefficients(mem, degree, relation, done) {
  const fields = U.chain(Array.from({ length: degree + 1 }, (_, i) => new U.Field({
    row: mem.coef[degree - i], label: `Coefficient of ${POWER[degree - i] || '1'}`, placeholder: '0', class: 'small',
    onchange: (r) => { mem.coef[degree - i] = r; U.save(); },
  })), done);
  const el = h('div', { class: 'polynomial' }, fields.map((f, i) => h('span', { class: 'term' }, f.el, h('span', {}, `${POWER[degree - i]}${i < degree ? ' +' : ` ${relation}`}`))));
  return { el, fields, read: () => fields.map((f) => U.evalReal(f.row)) };
}

function equation(screen) {
  const mem = U.store('equation', { mode: 'poly', size: 2, degree: 2, system: [], coef: [], solve: [], target: 'x', guess: [] });
  const body = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const modes = {
    system() {
      const n = mem.size, names = ['x', 'y', 'z', 't'];
      const run = () => U.attempt(out, () => {
        const r = linearSystem(rows.map((l) => l.map((f) => U.evalReal(f.row))));
        if (r.none) return U.note(r.none === 'none' ? 'No solution' : 'Infinitely many solutions');
        return U.results(r.items.map((v, i) => [names[i], U.drawReal(v)]));
      });
      const rows = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => new U.Field({
        row: mem.system[i]?.[j === n ? 4 : j], placeholder: '0', class: 'small', label: `Equation ${i + 1}, ${j === n ? 'constant' : names[j]}`,
        onchange: (r) => { (mem.system[i] ??= [])[j === n ? 4 : j] = r; U.save(); },
      })));
      U.chain(rows.flat(), run);
      body.replaceChildren(
        U.choices('Unknowns', [2, 3, 4].map((v) => [v, `${v} unknowns`]), n, (v) => { mem.size = v; show(); }),
        h('table', { class: 'grid' }, h('tr', {}, names.slice(0, n).map((v) => h('th', {}, v)), h('th', {}, '=')), rows.map((l) => h('tr', {}, l.map((f) => h('td', {}, f.el))))),
        U.action('Solve', run, 'go'));
      rows[0][0].activate();
    },
    poly() {
      const run = () => U.attempt(out, () => {
        const c = p.read(), roots = polynomialRoots(c);
        const list = roots.map((r, i) => [`x${'₁₂₃₄'[i]}`, U.drawNumber(r)]);
        if (c.length === 3) { const v = vertex(c); list.push([`${v.kind === 'minimum' ? 'Minimum' : 'Maximum'} at x`, U.drawReal(v.x)], [`${v.kind === 'minimum' ? 'Minimum' : 'Maximum'} y`, U.drawReal(v.y)]); }
        return U.results(list);
      });
      const p = coefficients(mem, mem.degree, '= 0', run);
      body.replaceChildren(U.choices('Degree', [[2, 'Quadratic'], [3, 'Cubic'], [4, 'Quartic']], mem.degree, (v) => { mem.degree = v; show(); }), p.el, U.action('Solve', run, 'go'));
      p.fields[0].activate();
    },
    solver() {
      const run = () => U.attempt(out, () => {
        const at = eq.row.indexOf('=');
        const row = at < 0 ? eq.row : ['(', ...eq.row.slice(0, at), ')', '-', '(', ...eq.row.slice(at + 1), ')'];
        if (!row.length || at === 0 || at === eq.row.length - 1) fail('syntax');
        const f = asFunction(row, U.context(), mem.target);
        const root = solve(f, U.evalReal(guess.row).x), v = F(root);
        state.vars[mem.target] = v;
        U.save();
        return [U.results([[mem.target, U.drawNumber(v)], ['Left − right', f(root)]]), U.note(`Stored in ${mem.target}. Another starting value may lead to another solution.`)];
      });
      const eq = new U.Field({ row: mem.solve, label: 'Equation', placeholder: 'x²=2', onchange: (r) => { mem.solve = r; U.save(); } });
      const guess = new U.Field({ row: mem.guess, label: 'Starting value', placeholder: '0', onchange: (r) => { mem.guess = r; U.save(); } });
      U.chain([eq, guess], run);
      body.replaceChildren(U.labelled('Equation (the = sign is in the Memory tab)', eq),
        h('span', { class: 'caption' }, 'Solve for'), U.choices('Solve for', VARS.map((v) => [v, v]), mem.target, (v) => { mem.target = v; U.save(); }),
        U.labelled('Starting value', guess), U.action('Solve', run, 'go'));
      eq.activate();
    },
  };
  const show = () => { out.replaceChildren(); modes[mem.mode](); U.save(); };
  screen.append(U.choices('Kind of equation', [['poly', 'Polynomial'], ['system', 'System'], ['solver', 'Any equation']], mem.mode, (v) => { mem.mode = v; show(); }), body, out);
  show();
}

function inequalities(screen) {
  const mem = U.store('inequality', { degree: 2, op: '>', coef: [] });
  const body = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const show = () => {
    out.replaceChildren();
    const run = () => U.attempt(out, () => {
      const parts = inequality(p.read(), mem.op);
      if (!parts.length) return U.note('No solution');
      return h('ul', { class: 'intervals' }, parts.map(({ lo, hi, closed }) => {
        const sign = closed ? ' ≤ ' : ' < ';
        if (!lo && !hi) return h('li', {}, 'All real numbers');
        if (lo === hi) return h('li', {}, 'x = ', U.drawReal(lo));
        return h('li', {}, lo && U.drawReal(lo), lo && sign, 'x', hi && sign, hi && U.drawReal(hi));
      }));
    });
    const p = coefficients(mem, mem.degree, `${mem.op} 0`, run);
    body.replaceChildren(p.el, U.action('Solve', run, 'go'));
    p.fields[0].activate();
    U.save();
  };
  screen.append(U.choices('Degree', [[2, 'Quadratic'], [3, 'Cubic'], [4, 'Quartic']], mem.degree, (v) => { mem.degree = v; show(); }),
    U.choices('Relation', ['>', '<', '≥', '≤'].map((o) => [o, o]), mem.op, (v) => { mem.op = v; show(); }), body, out);
  show();
}

function ratio(screen) {
  const mem = U.store('ratio', { mode: 'third', a: [], b: [], c: [] });
  const body = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const show = () => {
    out.replaceChildren();
    const third = mem.mode === 'third';
    const field = (k, label) => new U.Field({ row: mem[k], label, placeholder: '0', class: 'small', onchange: (r) => { mem[k] = r; U.save(); } });
    const [a, b, c] = [field('a', 'A'), field('b', 'B'), field('c', third ? 'D' : 'C')];
    const run = () => U.attempt(out, () => {
      const [x, y, z] = [a, b, c].map((f) => U.evalReal(f.row));
      return U.results([['X', U.drawReal(third ? rdiv(rmul(x, z), y) : rdiv(rmul(y, z), x))]]);
    });
    U.chain([a, b, c], run);
    const X = h('b', {}, 'X');
    body.replaceChildren(h('div', { class: 'ratio' }, a.el, ':', b.el, '=', ...(third ? [X, ':', c.el] : [c.el, ':', X])), U.action('Solve', run, 'go'));
    a.activate();
    U.save();
  };
  screen.append(U.choices('Unknown', [['third', 'A : B = X : D'], ['fourth', 'A : B = C : X']], mem.mode, (v) => { mem.mode = v; show(); }), body, out);
  show();
}

function table(screen) {
  const mem = U.store('table', { start: ['1'], end: ['5'], step: ['1'] });
  const out = h('div', { class: 'out' });
  const fn = (k) => new U.Field({ row: state.functions[k], label: `${k}(x)`, placeholder: k === 'g' ? 'optional' : 'x²', onchange: (r) => { state.functions[k] = r; U.save(); } });
  const range = (k, label) => new U.Field({ row: mem[k], label, placeholder: '0', class: 'small', onchange: (r) => { mem[k] = r; U.save(); } });
  const [f, g] = [fn('f'), fn('g')], [a, b, s] = [range('start', 'Start'), range('end', 'End'), range('step', 'Step')];
  const run = () => U.attempt(out, () => {
    const used = [['f', f], ['g', g]].filter(([, x]) => x.row.length).map(([k, x]) => [k, asFunction(x.row, U.context())]);
    if (!used.length) fail('undefined', 'Write a function of x first');
    const [lo, hi, step] = [a, b, s].map((x) => U.evalReal(x.row).x);
    const count = Math.floor((hi - lo) / step + 1e-9) + 1;
    if (!(step !== 0 && count >= 1)) fail('argument', 'The step does not lead from start to end');
    if (count > 200) fail('argument', `That is ${count} rows; the limit is 200`);
    const cell = (y, x) => { try { return U.drawReal(y(x), 'decimal'); } catch { return 'Error'; } };
    return h('table', { class: 'values' }, h('tr', {}, h('th', {}, 'x'), used.map(([k]) => h('th', {}, `${k}(x)`))),
      Array.from({ length: count }, (_, i) => Number((lo + i * step).toPrecision(13))).map((x) => h('tr', {}, h('td', {}, U.drawReal(x, 'decimal')), used.map(([, y]) => h('td', {}, cell(y, x))))));
  });
  U.chain([f, g, a, b, s], run);
  screen.append(U.labelled('f(x) =', f), U.labelled('g(x) =', g),
    h('div', { class: 'three' }, U.labelled('Start', a), U.labelled('End', b), U.labelled('Step', s)), U.action('Make the table', run, 'go'), out);
  f.activate();
}

export default {
  equation: { name: 'Equation', about: 'Polynomials, systems and a solver', mount: equation },
  inequality: { name: 'Inequality', about: 'Degree 2 to 4', mount: inequalities },
  table: { name: 'Table', about: 'Values of f(x) and g(x)', mount: table },
  ratio: { name: 'Ratio', about: 'Find the missing term', mount: ratio },
};
