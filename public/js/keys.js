// Key definitions: [face, action, spoken name]. An action is a token id, a template
// {t, fill}, a list of both, or a command ':name'.
const T = (t, ...fill) => ({ t, fill });

export const TRAYS = {
  main: ['Basic', [
    [{ frac: ['▫', '▫'] }, T('frac'), 'Fraction'], ['√', T('sqrt'), 'Square root'], ['x²', T('pow', ['2']), 'Square'], ['xⁿ', T('pow'), 'Power'], ['(', '('], [')', ')'],
    ['π', 'π'], ['e', 'e'], ['x⁻¹', T('pow', ['-', '1']), 'Reciprocal'], ['ⁿ√', T('root'), 'Root'], ['%', '%'], [',', ',', 'Separator'],
    ['x', 'x'], ['log', 'log('], ['ln', 'ln('], ['logₐ', T('logb'), 'Logarithm, any base'], ['n!', '!', 'Factorial'], ['|x|', T('abs'), 'Absolute value'],
  ]],
  trig: ['Trig', [
    ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['sin⁻¹', 'asin('], ['cos⁻¹', 'acos('], ['tan⁻¹', 'atan('],
    ['sinh', 'sinh('], ['cosh', 'cosh('], ['tanh', 'tanh('], ['sinh⁻¹', 'asinh('], ['cosh⁻¹', 'acosh('], ['tanh⁻¹', 'atanh('],
    ['°', '°', 'Degrees'], ['′', '′', 'Minutes'], ['″', '″', 'Seconds'], ['Pol', 'Pol(', 'To polar'], ['Rec', 'Rec(', 'To rectangular'], [',', ',', 'Separator'],
  ]],
  calculus: ['Calculus', [
    ['∫', T('integ'), 'Integral'], ['d/dx', T('deriv'), 'Derivative'], ['Σ', T('sum'), 'Sum'], ['Π', T('prod'), 'Product'], ['f(x)', 'f('], ['g(x)', 'g('],
    ['nPr', 'P', 'Permutations'], ['nCr', 'C(n,r)', 'Combinations'], ['÷R', '÷R', 'Divide with remainder'], ['GCD', 'GCD('], ['LCM', 'LCM('], [',', ',', 'Separator'],
    ['x', 'x'], ['a b/c', T('mixed'), 'Mixed fraction'], ['0.3̅', T('rec'), 'Recurring digits'], ['Int', 'Int(', 'Integer part'], ['Rnd', 'Rnd(', 'Round'], ['RanInt', 'RanInt(', 'Random integer'],
  ]],
  vars: ['Memory', [
    ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['E', 'E'], ['F', 'F'],
    ['x', 'x'], ['y', 'y'], ['z', 'z'], ['→', '→', 'Store in'], ['=', '=', 'Equals sign'], ['View', ':memory', 'View memory'],
    ['Ans', 'Ans'], ['PreAns', 'PreAns'], ['<', '<'], ['>', '>'], ['≤', '≤'], ['≥', '≥'],
  ]],
  complex: ['Complex', [
    ['i', 'i'], ['∠', '∠', 'Angle'], ['|z|', T('abs'), 'Modulus'], ['Arg', 'Arg('], ['Conj', 'Conj('], ['√', T('sqrt'), 'Square root'],
    ['ReP', 'ReP(', 'Real part'], ['ImP', 'ImP(', 'Imaginary part'], ['x²', T('pow', ['2']), 'Square'], ['xⁿ', T('pow'), 'Power'], ['(', '('], [')', ')'],
  ]],
  matrix: ['Matrix', [
    ['MatA', 'MatA'], ['MatB', 'MatB'], ['MatC', 'MatC'], ['MatD', 'MatD'], ['MatAns', 'MatAns'], ['M⁻¹', T('pow', ['-', '1']), 'Inverse'],
    ['det', 'det('], ['Trn', 'Trn(', 'Transpose'], ['Ident', 'Identity(', 'Identity'], ['Ref', 'Ref('], ['Rref', 'Rref('], ['M²', T('pow', ['2']), 'Square'],
    ['(', '('], [')', ')'], ['|M|', T('abs'), 'Absolute values'],
  ]],
  vector: ['Vector', [
    ['VctA', 'VctA'], ['VctB', 'VctB'], ['VctC', 'VctC'], ['VctD', 'VctD'], ['VctAns', 'VctAns'], ['•', '·', 'Dot product'],
    ['|v|', T('abs'), 'Length'], ['Angle', 'Angle('], ['UnitV', 'UnitV(', 'Unit vector'], [',', ',', 'Separator'], ['(', '('], [')', ')'],
  ]],
  sheet: ['Cells', [
    ['Pick', ':pick', 'Pick a cell'], ['$', ':absolute', 'Fix the reference'], [':', ':', 'Range'], ['Sum', 'Sum('], ['Mean', 'Mean('], [')', ')'],
    ['Min', 'Min('], ['Max', 'Max('], ['Copy', ':copy'], ['Paste', ':paste'], ['Fill ↓', ':fill-down', 'Fill down'], ['Fill →', ':fill-right', 'Fill right'],
  ]],
  base: ['Base-N', [
    ['A', 'hA'], ['B', 'hB'], ['C', 'hC'], ['D', 'hD'], ['E', 'hE'], ['F', 'hF'],
    ['and', 'and'], ['or', 'or'], ['xor', 'xor'], ['xnor', 'xnor'], ['Not', 'Not('], ['Neg', 'Neg('],
    ['(', '('], [')', ')'],
  ]],
};
export const COMMON = ['main', 'trig', 'calculus', 'vars'];
export const NAV = [
  ['◀', ':left', 'Left'], ['▶', ':right', 'Right'], ['▲', ':up', 'Up'], ['▼', ':down', 'Down'], ['Catalog', ':catalog'], ['Ans', 'Ans'],
];
export const PAD = [
  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '/', 'Divide', 'op'], ['⌫', ':backspace', 'Delete', 'edit'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*', 'Times', 'op'], ['AC', ':clear', 'Clear', 'edit'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['−', '-', 'Minus', 'op'], ['Form', ':format', 'Change the form of the result', 'edit'],
  ['0', '0'], ['.', '.', 'Decimal mark'], ['×10ⁿ', T('e10'), 'Times ten to the power'], ['+', '+', 'Plus', 'op'], ['=', ':enter', 'Equals', 'go'],
];
// Physical keyboard.
export const KEYBOARD = {
  '*': '*', '/': '/', '+': '+', '-': '-', '(': '(', ')': ')', '.': '.', ',': ',', '%': '%', '!': '!', '<': '<', '>': '>', '^': T('pow'),
  Enter: ':enter', '=': ':enter', Backspace: ':backspace', Escape: ':clear', ArrowLeft: ':left', ArrowRight: ':right', ArrowUp: ':up', ArrowDown: ':down',
  x: 'x', y: 'y', z: 'z', i: 'i', e: 'e', p: 'π',
};
