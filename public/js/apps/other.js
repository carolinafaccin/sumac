// Base-N and Chance & angles.
import { evalBase, formatBase, BASES } from '../basen.js';
import { rsin, rcos, rtan, int, convertAngle } from '../num.js';
import * as U from '../ui.js';

const { h } = U;

function baseN(screen) {
  const mem = U.store('base', { base: 'dec', input: [], ans: 0n });
  const NAMES = { dec: 'Decimal', hex: 'Hexadecimal', bin: 'Binary', oct: 'Octal' };
  const out = h('div', { class: 'out', 'aria-live': 'polite' });
  const digits = (v, b) => [...formatBase(v, b)].map((d) => (/[A-F]/.test(d) ? `h${d}` : d));
  const groups = (s, n) => s.replace(new RegExp(`(?<=\\w)(?=(\\w{${n}})+$)`, 'g'), ' ');
  const field = new U.Field({ row: mem.input, label: 'Expression', class: 'main', placeholder: '0', onchange: (r) => { mem.input = r; } });
  const draw = () => out.replaceChildren(U.results(Object.keys(BASES).map((b) => [NAMES[b], h('span', { class: 'digits' }, groups(formatBase(mem.ans, b), b === 'bin' ? 4 : b === 'hex' ? 4 : 3))])));
  const run = () => {
    if (field.row.length) U.attempt(out, () => { mem.ans = evalBase(field.row, mem.base, mem.ans); draw(); return [...out.childNodes]; });
    U.save();
  };
  field.onenter = run;
  screen.append(U.choices('Base of the input', Object.entries(NAMES), mem.base, (b) => {
    try { if (field.row.length) mem.ans = evalBase(field.row, mem.base, mem.ans); } catch { /* keep the last result */ }
    mem.base = b;
    field.set(digits(mem.ans, b));
    draw();
    U.save();
  }), field.el, out, U.note('Whole numbers of 32 bits, with a sign.'));
  draw();
  field.activate();
}

function chance(screen) {
  const mem = U.store('chance', { mode: 'dice', count: 2, tries: 100, angle: 30 });
  const body = h('div');
  const random = (n) => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 2 ** 32 - (2 ** 32 % n)); return a[0] % n; };
  const throwing = (faces, noun, label) => {
    const out = h('div', { class: 'out', 'aria-live': 'polite' });
    const run = () => {
      const n = mem.count, sums = Array.from({ length: mem.tries }, () => Array.from({ length: n }, () => random(faces) + (faces === 6 ? 1 : 0)));
      const counts = new Map();
      for (let v = faces === 6 ? n : 0; v <= (faces === 6 ? 6 * n : n); v++) counts.set(v, 0);
      sums.forEach((s) => { const v = s.reduce((a, b) => a + b, 0); counts.set(v, counts.get(v) + 1); });
      const most = Math.max(...counts.values());
      out.replaceChildren(h('table', { class: 'chart' }, h('tr', {}, h('th', {}, label), h('th', {}, 'Times'), h('th', {}, 'Share')),
        [...counts].map(([v, c]) => { const bar = h('i'); bar.style.width = `${(c / most) * 100}%`; return h('tr', {}, h('th', {}, String(v)), h('td', {}, bar, String(c)), h('td', {}, `${((c / mem.tries) * 100).toFixed(1)}%`)); })),
      U.note(`Last throw: ${sums.at(-1).map((v) => (faces === 6 ? v : v ? 'heads' : 'tails')).join(', ')}`));
    };
    body.replaceChildren(h('div', { class: 'line' }, h('span', {}, noun), U.choices(noun, [1, 2, 3].map((v) => [v, String(v)]), mem.count, (v) => { mem.count = v; U.save(); })),
      h('div', { class: 'line' }, h('span', {}, 'Throws'), U.choices('Throws', [1, 10, 100, 1000].map((v) => [v, String(v)]), mem.tries, (v) => { mem.tries = v; U.save(); })), U.action('Throw', run, 'go'), out);
  };
  const circle = () => {
    const NS = 'http://www.w3.org/2000/svg', out = h('div', { class: 'out' });
    const el = (t, a) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    const pic = el('svg', { viewBox: '-1.25 -1.25 2.5 2.5', class: 'circle', role: 'img', 'aria-label': 'Unit circle' });
    const slider = h('input', { type: 'range', min: 0, max: 360, step: 1, value: mem.angle, 'aria-label': 'Angle in degrees', oninput: () => { mem.angle = Number(slider.value); draw(); U.save(); } });
    const draw = () => {
      const a = (mem.angle * Math.PI) / 180, [x, y] = [Math.cos(a), -Math.sin(a)], d = int(mem.angle);
      pic.replaceChildren(el('path', { d: 'M-1.2 0H1.2M0 -1.2V1.2', class: 'axis' }), el('circle', { r: 1, class: 'ring' }),
        el('path', { d: `M0 0H${x}`, class: 'cos' }), el('path', { d: `M${x} 0V${y}`, class: 'sin' }), el('path', { d: `M0 0L${x} ${y}`, class: 'radius' }), el('circle', { cx: x, cy: y, r: 0.045, class: 'dot' }));
      let tan;
      try { tan = U.drawReal(rtan(d, 'deg')); } catch { tan = 'Not defined'; }
      out.replaceChildren(U.results([['Degrees', U.drawReal(d)], ['Radians', U.drawReal(convertAngle(d, 'deg', 'rad'))], ['sin', U.drawReal(rsin(d, 'deg'))], ['cos', U.drawReal(rcos(d, 'deg'))], ['tan', tan]]));
    };
    body.replaceChildren(pic, slider, h('div', { class: 'choices' }, [0, 30, 45, 60, 90, 120, 180, 270].map((v) => h('button', { onclick: () => { slider.value = v; mem.angle = v; draw(); } }, `${v}°`))), out);
    draw();
  };
  const show = () => ({ dice: () => throwing(6, 'Dice', 'Sum'), coins: () => throwing(2, 'Coins', 'Heads'), circle })[mem.mode]();
  screen.append(U.choices('Activity', [['dice', 'Dice'], ['coins', 'Coins'], ['circle', 'Unit circle']], mem.mode, (v) => { mem.mode = v; show(); U.save(); }), body);
  show();
}
export default {
  base: { name: 'Base-N', about: 'Binary, octal, decimal, hexadecimal', tab: 'base', only: true, mount: baseN },
  chance: { name: 'Chance and circle', about: 'Dice, coins and the unit circle', keypad: false, mount: chance },
};
