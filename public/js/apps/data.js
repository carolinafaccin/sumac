// Statistics and Distribution.
import { fail } from '../num.js';
import * as S from '../stats.js';
import * as U from '../ui.js';

const { h } = U;

function statistics(screen) {
  const mem = U.store('statistics', { two: false, freq: false, rows: [], model: 'linear' });
  const body = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const columns = () => ['x', ...(mem.two ? ['y'] : []), ...(mem.freq ? ['f'] : [])];
  const data = () => mem.rows.filter((r) => r?.x?.length).map((r) => ({
    x: U.evalReal(r.x).x, y: mem.two ? U.evalReal(r.y || []).x : 0, f: mem.freq && r.f?.length ? U.evalReal(r.f).x : 1,
  }));
  const describe = () => U.attempt(out, () => {
    if (data().some((r) => r.f < 0)) fail('argument', 'Frequencies cannot be negative');
    return U.results(S.summary(data(), mem.two).map(([k, hint, v]) => [k, v, hint]));
  });
  const fit = () => U.attempt(out, () => {
    const box = h('div'), m = S.MODELS[mem.model], r = S.regression(data(), mem.model);
    const est = (label, f) => {
      const res = h('span', { class: 'estimate' });
      const field = new U.Field({ label, class: 'small', placeholder: '0', onenter: () => {
        try { const v = [f(U.evalReal(field.row).x)].flat().filter(Number.isFinite); res.replaceChildren(...(v.length ? v.flatMap((x, i) => [i ? ' or ' : '', U.drawReal(x, 'decimal')]) : ['No value'])); } catch (e) { res.replaceChildren(U.message(e)); }
      } });
      return h('div', { class: 'line' }, h('span', {}, label), field.el, h('span', {}, '→'), res);
    };
    box.append(U.choices('Model', Object.entries(S.MODELS).map(([k, v]) => [k, v.name]), mem.model, (v) => { mem.model = v; U.save(); fit(); }),
      h('p', { class: 'formula' }, m.eq), U.results(r.params), est('y from x =', r.predict), est('x from y =', r.inverse));
    return box;
  });
  const show = (focus = 0) => {
    const cols = columns();
    let n = mem.rows.length;
    while (n && !Object.values(mem.rows[n - 1] || {}).some((r) => r?.length)) n--;
    mem.rows.length = n;
    const table = h('table', { class: 'grid' }, h('tr', {}, h('th'), cols.map((c) => h('th', {}, c === 'f' ? 'Freq' : c))));
    const fields = [];
    const addRow = (i) => {
      const line = cols.map((c, j) => {
        const f = new U.Field({ row: mem.rows[i]?.[c], label: `${c}, row ${i + 1}`, placeholder: c === 'f' ? '1' : '', class: 'small', onchange: (r) => {
          (mem.rows[i] ??= {})[c] = r;
          U.save();
          if (i === fields.length - 1 && r.length) addRow(i + 1);
        } });
        f.onenter = () => (fields[i][j + 1] ?? fields[i + 1]?.[0])?.activate();
        return f;
      });
      fields.push(line);
      table.append(h('tr', {}, h('th', {}, String(i + 1)), line.map((f) => h('td', {}, f.el))));
    };
    for (let i = 0; i <= n; i++) addRow(i);
    body.replaceChildren(table, h('div', { class: 'actions' }, U.action('Statistics', describe, 'go'), mem.two && U.action('Regression', fit, 'go'),
      U.action('Clear data', () => { if (confirm('Clear all the data in this table?')) { mem.rows = []; out.replaceChildren(); show(); U.save(); } })));
    fields[focus][0].activate();
  };
  screen.append(U.choices('Variables', [[false, 'One variable'], [true, 'Two variables']], mem.two, (v) => { mem.two = v; out.replaceChildren(); show(); U.save(); }),
    U.choices('Frequency column', [[false, 'No frequencies'], [true, 'Frequencies']], mem.freq, (v) => { mem.freq = v; out.replaceChildren(); show(); U.save(); }), body, out);
  show();
}

const MU = ['mu', 'Mean μ', '0'], SIGMA = ['sigma', 'Standard deviation σ', '1'], X = ['x', 'x', '0'], N = ['n', 'Trials n', '10'], P = ['p', 'Probability p', '0.5'], L = ['l', 'Mean λ', '1'];
const KINDS = {
  npd: ['Normal density', [X, MU, SIGMA], S.normalPdf, 'p'],
  ncd: ['Normal cumulative', [['lo', 'Lower', '-1'], ['hi', 'Upper', '1'], MU, SIGMA], S.normalCdf, 'P'],
  inv: ['Inverse normal', [['area', 'Area to the left', '0.5'], MU, SIGMA], S.normalInv, 'x'],
  bpd: ['Binomial, exactly x', [X, N, P], S.binomialPdf, 'P'],
  bcd: ['Binomial, up to x', [X, N, P], S.binomialCdf, 'P'],
  ppd: ['Poisson, exactly x', [X, L], S.poissonPdf, 'P'],
  pcd: ['Poisson, up to x', [X, L], S.poissonCdf, 'P'],
};
function distribution(screen) {
  const mem = U.store('distribution', { kind: 'ncd', values: {} });
  const body = h('div'), out = h('div', { class: 'out', 'aria-live': 'polite' });
  const show = () => {
    const [, params, f, name] = KINDS[mem.kind];
    out.replaceChildren();
    const run = () => U.attempt(out, () => U.results([[name, f(...fields.map((x, i) => U.evalReal(x.row.length ? x.row : [...params[i][2]]).x))]]));
    const fields = U.chain(params.map(([k, label, def]) => new U.Field({ row: mem.values[k], label, placeholder: def.replace('-', '−'), class: 'small', onchange: (r) => { mem.values[k] = r; U.save(); } })), run);
    body.replaceChildren(h('div', { class: 'form' }, fields.map((x, i) => U.labelled(params[i][1], x))), U.action('Calculate', run, 'go'));
    fields[0].activate();
    U.save();
  };
  screen.append(U.choices('Distribution', Object.entries(KINDS).map(([k, v]) => [k, v[0]]), mem.kind, (v) => { mem.kind = v; show(); }), body, out);
  show();
}
export default {
  statistics: { name: 'Statistics', about: 'Summaries and regressions', mount: statistics },
  distribution: { name: 'Distribution', about: 'Normal, binomial and Poisson', mount: distribution },
};
