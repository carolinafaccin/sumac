// Row -> DOM, in textbook notation, with an optional caret.
import { kind, label, isRef } from './tokens.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
const span = (cls, ...c) => h('span', { class: cls }, ...c);
const svg = (cls, viewBox, d) => {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('class', cls); s.setAttribute('viewBox', viewBox); s.setAttribute('preserveAspectRatio', 'none');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', d);
  s.append(p);
  return s;
};
const radical = (inner) => span('sqrt', svg('radical', '0 0 10 20', 'M0 12 L2.5 10.5 L5.5 19 L10 0.5'), span('rad', inner));

export const paths = new WeakMap(); // row element -> path in the edited expression

function template(node, sub, words) {
  const a = (i, cls = '') => { const r = sub(i); if (cls) r.classList.add(cls); return r; };
  switch (node.t) {
    case 'frac': return [span('frac', a(0), a(1))];
    case 'mixed': return [a(0), span('frac', a(1), a(2))];
    case 'sqrt': return [radical(a(0))];
    case 'root': return [a(0, 'index'), radical(a(1))];
    case 'pow': return [a(0, 'sup')];
    case 'e10': return [words('×10'), a(0, 'sup')];
    case 'abs': return [span('abs', a(0))];
    case 'logb': return [words('log'), a(0, 'subs'), paren(a(1))];
    case 'integ': return [span('limits', a(1), span('big', '∫'), a(0)), a(2), words(' dx')];
    case 'deriv': return [span('frac', span('row', 'd'), span('row', 'dx')), paren(a(0)), span('at', words('x='), a(1))];
    case 'sum': case 'prod': return [span('limits', a(1), span('big', node.t === 'sum' ? 'Σ' : 'Π'), span('row', 'x=', a(0))), paren(a(2))];
    case 'rec': return [a(0, 'rec')];
    default: return [];
  }
}
const paren = (inner, open = false) => span('par', span('lp'), inner, span(open ? 'rp ghost' : 'rp'));

// o: {caret: {path, i}, comma, group}
export function renderRow(row, o = {}, path = []) {
  const root = span('row');
  paths.set(root, path);
  const same = o.caret && JSON.stringify(o.caret.path) === JSON.stringify(path);
  if (!row.length && (path.length || !o.caret)) root.classList.add('empty');
  const breaks = o.group ? groupBreaks(row) : null;
  const stack = [root];
  const top = () => stack.at(-1);
  row.forEach((node, i) => {
    if (same && o.caret.i === i) top().append(span('caret'));
    if (typeof node === 'object') {
      const el = span(`n t-${node.t}`, ...template(node, (k) => renderRow(node.a[k], o, [...path, [i, k]]), (w) => span('word', w)));
      el.dataset.i = i;
      if (node.t === 'pow' || node.t === 'e10') {
        const kids = [...top().children].reverse(), base = kids.find((k) => !k.classList.contains('caret'));
        if (base && node.t === 'pow') {
          const g = span('raised');
          top().replaceChild(g, base);
          // A raised fraction gets parentheses, so that only the whole fraction can be meant.
          const whole = /\bt-(frac|mixed)\b/.test(base.className);
          g.append(whole ? paren(base) : base, ...(top().lastElementChild?.classList.contains('caret') ? [top().lastElementChild] : []), el);
          return;
        }
      }
      top().append(el);
      return;
    }
    const k = isRef(node) ? 'ref' : kind(node);
    let text = isRef(node) ? node.slice(1) : label(node);
    if (o.comma) text = node === '.' ? ',' : node === ',' ? ';' : text;
    if (k === 'open' || k === 'fn') {
      if (k === 'fn') { const f = span('n fn', text.slice(0, -1)); f.dataset.i = i; top().append(f); }
      const p = paren(span('in'), true);
      p.firstChild.dataset.i = i;
      top().append(p);
      stack.push(p.children[1]);
      return;
    }
    if (k === 'close' && stack.length > 1) {
      const rp = stack.pop().nextSibling;
      rp.className = 'rp';
      rp.dataset.i = i;
      return;
    }
    const prev = row[i - 1];
    const prefix = (node === '-' || node === '+') && (i === 0 || (typeof prev === 'string' && ['op', 'open', 'fn', 'comma', 'rel'].includes(kind(prev))));
    const el = span(`n k-${prefix ? 'sign' : k}${breaks?.has(i) ? ' gap' : ''}`, text);
    el.dataset.i = i;
    top().append(el);
  });
  if (same && o.caret.i === row.length) top().append(span('caret'));
  return root;
}
// Indices of the digits that start a group of three in the integer part of a number.
function groupBreaks(row) {
  const out = new Set();
  for (let i = 0; i < row.length; i++) {
    if (!/^\d$/.test(row[i]) || (i && row[i - 1] === '.')) continue;
    let j = i;
    while (/^\d$/.test(row[j])) j++;
    if (j - i > 4) for (let k = j - 3; k > i; k -= 3) out.add(k);
    if (row[j] === '.') { j++; while (/^\d$/.test(row[j])) j++; }
    i = j;
  }
  return out;
}

// Caret position nearest to a tap inside an element drawn by renderRow.
export function hit(root, target, x) {
  const row = (target.closest?.('.row') && root.contains(target.closest('.row')) ? target.closest('.row') : root.querySelector('.row'));
  let el = row;
  while (el && !paths.has(el)) el = el.parentElement.closest('.row');
  if (!el) return null;
  let best = null;
  for (const n of el.querySelectorAll('[data-i]')) {
    let owner = n.parentElement.closest('.row');
    while (owner && !paths.has(owner)) owner = owner.parentElement.closest('.row');
    if (owner !== el) continue;
    const r = n.getBoundingClientRect(), d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    if (!best || d < best.d) best = { d, i: Number(n.dataset.i) + (x > (r.left + r.right) / 2 ? 1 : 0) };
  }
  return { path: paths.get(el), i: best ? best.i : 0 };
}

// Spoken form of a row, for screen readers.
export function speak(row) {
  return row.map((n) => {
    if (typeof n === 'string') return isRef(n) ? n.slice(1) : n === '-' ? ' minus ' : n === '*' ? ' times ' : n === '/' ? ' divided by ' : n === '+' ? ' plus ' : label(n);
    const a = n.a.map(speak);
    return { frac: `(${a[0]} over ${a[1]})`, mixed: `${a[0]} and ${a[1]} over ${a[2]}`, sqrt: `square root of (${a[0]})`, pow: ` to the power ${a[0]} `, e10: ` times ten to the ${a[0]} `, abs: `absolute value of (${a[0]})`, rec: `${a[0]} recurring` }[n.t] ?? `${n.t}(${a.join(', ')})`;
  }).join('');
}
