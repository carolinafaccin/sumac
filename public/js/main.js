// Puts the pieces together: apps, keypad, catalog, memory and settings.
import { TRAYS, COMMON, NAV, PAD, KEYBOARD } from './keys.js';
import { TOKENS, VARS, label } from './tokens.js';
import * as U from './ui.js';
import calculate, { onReopen } from './apps/calculate.js';
import algebra from './apps/algebra.js';
import data from './apps/data.js';
import sheet from './apps/sheet.js';
import other from './apps/other.js';

const { $, h, state } = U;
const all = { ...calculate, ...algebra, ...data, ...sheet, ...other };
const ORDER = ['calculate', 'complex', 'equation', 'inequality', 'table', 'statistics', 'distribution', 'sheet', 'matrix', 'vector', 'base', 'ratio', 'chance'];
let app = {}, tab = 'main', folded = false;

// ---- keys ----
function press(act) {
  if (typeof act === 'string' && act[0] === ':' && act !== ':') return command(act.slice(1));
  const field = U.current();
  if (!field) return undefined;
  app.before?.(act);
  if (typeof act === 'string') field.editor.insert(act); else field.editor.template(act.t, act.fill);
  return field.changed();
}
const COMMANDS = {
  left() { move((e) => e.left()); },
  right() { move((e) => e.right()); },
  up() { move((e) => e.vertical(-1), app.up); },
  down() { move((e) => e.vertical(1), app.down); },
  backspace() { const f = U.current(); f?.editor.backspace(); f?.changed(); },
  clear() { if (app.clear) app.clear(); else U.current()?.set([]); },
  enter() { U.current()?.onenter?.(); },
  format() {
    if (app.format) return app.format();
    state.settings.result = state.settings.result === 'exact' ? 'decimal' : 'exact';
    U.save();
    U.openSheet('Results', U.note(`Results are now shown ${state.settings.result === 'exact' ? 'in exact form' : 'as decimals'}. Calculate again to see them.`));
    return undefined;
  },
  catalog, memory,
};
function move(f, otherwise) {
  const field = U.current();
  if (!field) return;
  if (f(field.editor)) field.draw(); else otherwise?.();
}
const command = (name) => (app.commands?.[name] ?? COMMANDS[name])?.();

function keyFace(face) {
  if (typeof face === 'string') return face;
  return h('span', { class: 'mini-frac' }, face.frac.map((t) => h('span', {}, t)));
}
function keyButton([face, act, name, cls = '']) {
  const comma = state.settings.comma;
  const shown = comma && face === '.' ? ',' : comma && face === ',' ? ';' : face;
  const b = h('button', { class: `key ${cls}` }, keyFace(shown));
  if (name) b.setAttribute('aria-label', name);
  const run = () => { if (state.settings.haptics) navigator.vibrate?.(8); press(act); };
  // Keys act on touch-down, and holding Delete repeats.
  let timer, handled = false;
  const stop = () => clearTimeout(timer);
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    handled = true;
    run();
    if (act === ':backspace') { const again = () => { run(); timer = setTimeout(again, 70); }; timer = setTimeout(again, 450); }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, stop));
  b.addEventListener('click', () => { if (!handled) run(); handled = false; }); // keyboard and screen readers
  return b;
}
function drawKeys() {
  const def = all[state.app], tabs = def.only ? [def.tab] : [...(def.tab ? [def.tab] : []), ...COMMON];
  if (!tabs.includes(tab)) tab = tabs[0];
  $('keys').hidden = def.keypad === false;
  $('tabs').replaceChildren(...tabs.map((t) => h('button', { role: 'tab', 'aria-selected': String(t === tab), onclick: () => { folded = t === tab && !folded; tab = t; drawKeys(); } }, TRAYS[t][0])));
  $('tray').hidden = folded; // tapping the open tab folds the function keys away
  $('tray').replaceChildren(...TRAYS[tab][1].map(keyButton));
  $('nav').replaceChildren(...NAV.filter((k) => !(def.only && k[1] === ':catalog')).map(keyButton));
  $('pad').replaceChildren(...PAD.map(keyButton));
}
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('sheet').open || e.target.matches?.('input, select')) return;
  if (['Enter', ' '].includes(e.key) && e.target.closest?.('button')) return;
  const base = state.app === 'base' && /^[a-f]$/i.test(e.key) ? `h${e.key.toUpperCase()}` : null;
  const act = base ?? (/^\d$/.test(e.key) ? e.key : KEYBOARD[e.key]);
  if (!act) return;
  e.preventDefault();
  press(act);
});

// ---- apps ----
function open(id) {
  state.app = all[id] ? id : 'calculate';
  const def = all[state.app];
  U.release();
  tab = def.tab ?? 'main';
  $('app-name').textContent = def.name;
  $('screen').replaceChildren();
  $('screen').scrollTop = 0;
  drawKeys();
  app = def.mount($('screen')) || {};
  U.save();
}
onReopen(() => open(state.app));
$('open-apps').onclick = () => U.openSheet('Apps', h('div', { class: 'apps' }, ORDER.map((id) => h('button', { 'aria-current': String(id === state.app), onclick: () => { U.closeSheet(); open(id); } }, h('b', {}, all[id].name), h('small', {}, all[id].about)))));

// ---- catalog and memory ----
function catalog() {
  const insert = (id) => () => { U.closeSheet(); press(id); };
  const group = (title, ids) => h('details', {}, h('summary', {}, title), h('div', { class: 'list' }, ids.map((id) => {
    const t = TOKENS.get(id);
    return h('button', { onclick: insert(id) }, h('b', {}, label(id).trim()), t.name && h('small', {}, `${t.name}${t.unit ? ` · ${t.unit}` : ''}`));
  })));
  const by = (f) => [...TOKENS].filter(([, t]) => f(t)).map(([id]) => id);
  const units = Map.groupBy([...TOKENS].filter(([, t]) => t.conv), ([, t]) => t.conv.group);
  U.openSheet('Catalog',
    group('Physical constants', by((t) => t.physical)),
    h('h3', {}, 'Unit conversions'), [...units].map(([g, l]) => group(g, l.map(([id]) => id))),
    h('h3', {}, 'More'),
    group('Number functions', ['Int(', 'Intg(', 'Rnd(', 'GCD(', 'LCM(', 'Ran#', 'RanInt(', 'Max(', 'Min(', 'Mean(', 'Sum(']),
    group('Angle units', ['deg', 'rad', 'grad']),
    group('Metric prefixes', by((t) => t.exp)),
    group('Comparisons', ['=', '≠', '<', '>', '≤', '≥']));
}
function memory() {
  U.openSheet('Memory', U.note('To store a value, type it, press →, then the letter.'), VARS.map((v) => h('div', { class: 'line memory' }, h('b', {}, v), state.vars[v] ? U.drawNumber(state.vars[v]) : U.draw(['0']),
    h('button', { disabled: !state.vars[v], onclick: () => { delete state.vars[v]; U.save(); memory(); } }, 'Clear'))));
}

// ---- settings ----
const ANGLES = [['deg', 'Degrees'], ['rad', 'Radians'], ['grad', 'Gradians']];
function applySettings() {
  const { angle, theme } = state.settings;
  $('angle').textContent = { deg: 'Deg', rad: 'Rad', grad: 'Grad' }[angle];
  document.documentElement.dataset.theme = theme;
}
$('angle').onclick = () => {
  const i = ANGLES.findIndex(([a]) => a === state.settings.angle);
  state.settings.angle = ANGLES[(i + 1) % 3][0];
  applySettings();
  U.save();
};
$('open-settings').onclick = () => {
  const s = state.settings;
  const set = (k, v) => { s[k] = v; applySettings(); U.save(); };
  const select = (title, k, items) => {
    const el = h('select', { onchange: () => set(k, items[el.selectedIndex][0]) }, items.map(([v, text]) => h('option', { selected: v === s[k] }, text)));
    return h('label', { class: 'line' }, h('span', {}, title), el);
  };
  const yesNo = [[true, 'On'], [false, 'Off']];
  U.openSheet('Settings',
    select('Angles', 'angle', ANGLES),
    select('Results', 'result', [['exact', 'Exact (√2, 1/3, π)'], ['decimal', 'Decimal']]),
    select('Fractions', 'mixed', [[false, 'Improper (7/3)'], [true, 'Mixed (2 1/3)']]),
    select('Complex results', 'polar', [[false, 'a + bi'], [true, 'r∠θ']]),
    select('Decimals', 'number', [['norm1', 'Automatic'], ['norm2', 'Automatic, longer'], ['fix', 'Fixed places'], ['sci', 'Scientific']]),
    select('Places or digits', 'digits', Array.from({ length: 10 }, (_, i) => [i, String(i)])),
    select('Decimal mark', 'comma', [[false, 'Point (1.5)'], [true, 'Comma (1,5)']]),
    select('Space between thousands', 'group', yesNo),
    select('Appearance', 'theme', [['auto', 'Same as the phone'], ['light', 'Light'], ['dark', 'Dark']]),
    select('Vibrate on key press', 'haptics', yesNo),
    U.action('Erase everything stored', () => { if (confirm('Erase the history, memories, data and settings?')) { localStorage.removeItem('sumac'); location.reload(); } }),
    U.note('Everything stays on this device. Sumac is an independent project, not affiliated with any calculator maker.'));
};
$('sheet-close').onclick = U.closeSheet;
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) U.closeSheet(); });
$('sheet').addEventListener('close', () => { drawKeys(); U.current()?.draw(); });

applySettings();
open(state.app);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
