// Shared state, editable fields and the bottom sheet.
import { Editor } from './editor.js';
import { DEFAULTS, realRow, complexRow } from './format.js';
import { evaluate } from './evaluate.js';
import { asReal, carg, cabs, CalcError, num, real } from './num.js';
import { h, hit, renderRow, speak } from './render.js';

export { h, renderRow };
export const $ = (id) => document.getElementById(id);

// ---- state, kept only on this device ----
const KEY = 'sumac';
const pack = (k, v) => (typeof v === 'bigint' ? { $big: String(v) } : v);
const unpack = (k, v) => (v && typeof v === 'object' && '$big' in v ? BigInt(v.$big) : v);
const load = () => { try { return JSON.parse(localStorage.getItem(KEY), unpack) || {}; } catch { return {}; } };
export const state = { app: 'calculate', vars: {}, ans: null, preAns: null, functions: { f: [], g: [] }, apps: {}, ...load() };
state.settings = { ...DEFAULTS, ...state.settings };
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state, pack)); } catch { /* private mode or full: keep going without saving */ }
}
// Per-app storage with defaults.
export const store = (id, defaults) => (state.apps[id] = { ...defaults, ...state.apps[id] });

export const context = (extra = {}) => ({
  angle: state.settings.angle, vars: state.vars, ans: state.ans, preAns: state.preAns, functions: state.functions,
  store: (name, v) => { state.vars[name] = v; }, ...extra,
});
export const evalReal = (row, extra) => (row.length ? asReal(evaluate(row, context(extra))) : real(0, []));
export const message = (e) => (e instanceof CalcError ? e.message : e instanceof RangeError ? 'The numbers are too large' : (console.error(e), 'Something went wrong with this calculation'));

// ---- drawing values ----
const opts = () => ({ comma: state.settings.comma, group: state.settings.group });
export const draw = (row) => h('span', { class: 'math', role: 'math', 'aria-label': speak(row) }, renderRow(row, opts()));
export const drawReal = (r, form) => draw(realRow(typeof r === 'number' ? { x: r, e: null } : r, state.settings, form));
export const valueRow = (v, form = state.settings.result) => (v.im ? complexRow(v, state.settings, form, carg, cabs) : realRow(v.re, state.settings, form));
export const drawNumber = (v, form) => draw(valueRow(v, form));
export const asValue = (x) => num(real(x));

// ---- editable fields ----
let active = null;
export const current = () => active;
export class Field {
  // o: {row, label, onchange(row), onenter(), placeholder}
  constructor({ row = [], ...o }) {
    Object.assign(this, { onchange() {}, onenter: null, placeholder: '' }, o);
    this.editor = new Editor(row);
    this.el = h('div', { class: `field ${o.class || ''}`, tabIndex: 0, role: 'textbox', 'aria-label': o.label || 'Expression' });
    this.el.addEventListener('focus', () => this.activate());
    this.el.addEventListener('pointerup', (e) => {
      const at = hit(this.el, e.target, e.clientX);
      if (at) this.editor.caret = structuredClone(at);
      this.activate(true);
    });
    this.draw();
  }
  get row() { return this.editor.row; }
  set(row) { this.editor.set(row); this.changed(); }
  activate(redraw = false) {
    if (active !== this) {
      const last = active;
      active = this;
      last?.draw();
      this.onfocus?.();
    } else if (!redraw) return;
    this.draw();
  }
  changed() { this.onchange(this.row); this.draw(); }
  draw() {
    const on = active === this;
    this.el.classList.toggle('active', on);
    const math = renderRow(this.row, { caret: on ? this.editor.caret : null, comma: state.settings.comma });
    math.classList.remove('empty');
    this.el.replaceChildren(math);
    if (!this.row.length && this.placeholder) this.el.append(h('span', { class: 'placeholder' }, this.placeholder));
    this.el.setAttribute('aria-valuetext', speak(this.row));
    if (on && this.el.isConnected) this.el.querySelector('.caret')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
export function release() { active = null; }
// Fields linked so that = moves to the next one, and the last one runs `done`.
export function chain(fields, done) {
  fields.forEach((f, i) => { f.onenter = () => (fields[i + 1] ? fields[i + 1].activate() : done?.()); });
  return fields;
}
export const labelled = (text, field) => h('label', { class: 'labelled', onclick: (e) => { if (!field.el.contains(e.target)) field.activate(); } }, h('span', {}, text), field.el);

// ---- controls ----
export function choices(name, items, value, pick) {
  const group = h('div', { class: 'choices', role: 'group', 'aria-label': name });
  const paint = (v) => group.replaceChildren(...items.map(([id, text]) => h('button', {
    'aria-pressed': String(id === v), onclick: () => { paint(id); pick(id); },
  }, text)));
  paint(value);
  return group;
}
export const action = (text, onclick, cls = '') => h('button', { class: `action ${cls}`, onclick }, text);
export const note = (text) => h('p', { class: 'note' }, text);
export const errorBox = (e) => h('p', { class: 'error', role: 'alert' }, typeof e === 'string' ? e : message(e));
export const results = (rows) => h('dl', { class: 'results' }, rows.flatMap(([name, value, hint]) => [
  h('dt', {}, name, hint && h('small', {}, hint)), h('dd', {}, typeof value === 'number' ? drawReal(value, 'decimal') : value),
]));
// Runs f and puts what it returns, or the error, in the box.
export function attempt(box, f) {
  try { box.replaceChildren(...[f()].flat()); } catch (e) { box.replaceChildren(errorBox(e)); }
  box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function openSheet(title, ...body) {
  $('sheet-title').textContent = title;
  $('sheet-body').replaceChildren(...body.flat());
  $('sheet-body').scrollTop = 0;
  if (!$('sheet').open) $('sheet').showModal();
}
export const closeSheet = () => $('sheet').close();
