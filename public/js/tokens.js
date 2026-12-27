// The vocabulary of an expression. An expression ("row") is an array whose items are
// token ids (strings) or templates {t, a: [row, …]} such as fractions and roots.
import { CONSTANTS, CONVERSIONS, PREFIXES } from './data.js';

export const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'x', 'y', 'z'];
export const MATS = ['MatA', 'MatB', 'MatC', 'MatD', 'MatAns'];
export const VECS = ['VctA', 'VctB', 'VctC', 'VctD', 'VctAns'];

// Template argument counts; arguments are stored in reading order, which is also caret order.
export const TEMPLATES = { frac: 2, mixed: 3, sqrt: 1, root: 2, pow: 1, e10: 1, abs: 1, logb: 2, integ: 3, deriv: 2, sum: 3, prod: 3, rec: 1 };

// kind: digit, op, fn (opens a parenthesis), const, var, post, rel, open, close, comma, …
export const TOKENS = new Map();
const def = (kind, entries) => entries.forEach(([id, label, extra]) => TOKENS.set(id, { kind, label: label ?? id, ...extra }));

def('digit', [...'0123456789.'].map((d) => [d]));
def('op', [['+'], ['-', '−'], ['*', '×'], ['/', '÷'], ['÷R'], ['·', '•'], ['P', '𝗣'], ['C(n,r)', '𝗖'], ['∠']]);
def('rel', [['=', '='], ['≠'], ['<'], ['>'], ['≤'], ['≥']]);
def('open', [['(']]);
def('close', [[')']]);
def('comma', [[',']]);
def('colon', [[':']]);
def('store', [['→']]);
def('const', [['π'], ['e'], ['i'], ['Ans'], ['PreAns'], ['Ran#']]);
def('var', VARS.map((v) => [v]));
def('mat', MATS.map((v) => [v]));
def('vec', VECS.map((v) => [v]));
def('fn', [
  'sin', 'cos', 'tan', ['asin', 'sin⁻¹'], ['acos', 'cos⁻¹'], ['atan', 'tan⁻¹'],
  'sinh', 'cosh', 'tanh', ['asinh', 'sinh⁻¹'], ['acosh', 'cosh⁻¹'], ['atanh', 'tanh⁻¹'],
  'log', 'ln', 'Pol', 'Rec', 'GCD', 'LCM', 'Int', 'Intg', 'Rnd', 'RanInt', 'f', 'g',
  'Arg', 'Conj', 'ReP', 'ImP', 'det', 'Trn', 'Ref', 'Rref', 'Identity', 'Angle', 'UnitV',
  'Sum', 'Mean', 'Min', 'Max', 'Not', 'Neg',
].map((f) => (Array.isArray(f) ? [`${f[0]}(`, `${f[1]}(`] : [`${f}(`])));
def('post', [['!'], ['%'], ['°'], ['′'], ['″'], ['deg', ' deg', { angle: 'deg' }], ['rad', ' rad', { angle: 'rad' }], ['grad', ' grad', { angle: 'grad' }]]);
def('post', Object.entries(PREFIXES).map(([p, exp]) => [`si:${p}`, p, { exp }]));
def('post', CONVERSIONS.map((c) => [`u:${c.id}`, ` ${c.from}▸${c.to}`, { conv: c }]));
def('const', CONSTANTS.map(([id, symbol, name, value, unit]) => [`c:${id}`, symbol, { value, name, unit, physical: true }]));
// Base-N
def('hex', [...'ABCDEF'].map((d) => [`h${d}`, d]));
def('logic', ['and', 'or', 'xor', 'xnor'].map((o) => [o, ` ${o} `]));

export const label = (id) => TOKENS.get(id)?.label ?? id;
export const kind = (id) => TOKENS.get(id)?.kind;
// Spreadsheet references are tokens of their own: @B3, @$B$3.
export const isRef = (id) => typeof id === 'string' && id[0] === '@';
export function parseRef(id) {
  const m = /^@(\$?)([A-E])(\$?)(\d+)$/.exec(id);
  return m && { c: m[2].charCodeAt(0) - 65, r: Number(m[4]) - 1, absC: !!m[1], absR: !!m[3] };
}
export const makeRef = ({ c, r, absC, absR }) => `@${absC ? '$' : ''}${String.fromCharCode(65 + c)}${absR ? '$' : ''}${r + 1}`;
