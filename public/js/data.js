// Physical constants (CODATA 2022, SI units) and unit conversions.
// [id, symbol, name, value, unit]
export const CONSTANTS = [
  ['c', 'c', 'Speed of light in vacuum', '299792458', 'm/s'],
  ['h', 'h', 'Planck constant', '6.62607015e-34', 'J s'],
  ['hbar', 'ħ', 'Reduced Planck constant', '1.054571817e-34', 'J s'],
  ['G', 'G', 'Newtonian constant of gravitation', '6.67430e-11', 'm³/(kg s²)'],
  ['g', 'g', 'Standard gravity', '9.80665', 'm/s²'],
  ['qe', 'qₑ', 'Elementary charge', '1.602176634e-19', 'C'],
  ['me', 'mₑ', 'Electron mass', '9.1093837139e-31', 'kg'],
  ['mp', 'mₚ', 'Proton mass', '1.67262192595e-27', 'kg'],
  ['mn', 'mₙ', 'Neutron mass', '1.67492750056e-27', 'kg'],
  ['u', 'u', 'Atomic mass constant', '1.66053906892e-27', 'kg'],
  ['NA', 'Nᴀ', 'Avogadro constant', '6.02214076e23', '1/mol'],
  ['kB', 'k', 'Boltzmann constant', '1.380649e-23', 'J/K'],
  ['R', 'R', 'Molar gas constant', '8.314462618', 'J/(mol K)'],
  ['Fa', 'F', 'Faraday constant', '96485.33212', 'C/mol'],
  ['Vm', 'Vₘ', 'Molar volume of ideal gas (273.15 K, 100 kPa)', '0.02271095464', 'm³/mol'],
  ['atm', 'atm', 'Standard atmosphere', '101325', 'Pa'],
  ['e0', 'ε₀', 'Vacuum electric permittivity', '8.8541878188e-12', 'F/m'],
  ['mu0', 'μ₀', 'Vacuum magnetic permeability', '1.25663706127e-6', 'N/A²'],
  ['Z0', 'Z₀', 'Impedance of vacuum', '376.730313412', 'Ω'],
  ['sigma', 'σ', 'Stefan–Boltzmann constant', '5.670374419e-8', 'W/(m² K⁴)'],
  ['b', 'b', 'Wien displacement constant', '2.897771955e-3', 'm K'],
  ['alpha', 'α', 'Fine-structure constant', '7.2973525643e-3', ''],
  ['a0', 'a₀', 'Bohr radius', '5.29177210544e-11', 'm'],
  ['Rinf', 'R∞', 'Rydberg constant', '10973731.568157', '1/m'],
  ['muB', 'μʙ', 'Bohr magneton', '9.2740100657e-24', 'J/T'],
  ['muN', 'μɴ', 'Nuclear magneton', '5.0507837393e-27', 'J/T'],
  ['Phi0', 'Φ₀', 'Magnetic flux quantum', '2.067833848e-15', 'Wb'],
  ['eV', 'eV', 'Electronvolt', '1.602176634e-19', 'J'],
  ['re', 'rₑ', 'Classical electron radius', '2.8179403205e-15', 'm'],
  ['lC', 'λᴄ', 'Compton wavelength', '2.42631023538e-12', 'm'],
];

// [id, from, to, group, factor as "p/q" or decimal]; the reverse conversion is generated.
const PAIRS = [
  ['in', 'in', 'cm', 'Length', '2.54'], ['ft', 'ft', 'm', 'Length', '0.3048'],
  ['yd', 'yd', 'm', 'Length', '0.9144'], ['mi', 'mile', 'km', 'Length', '1.609344'],
  ['nmi', 'n mile', 'm', 'Length', '1852'], ['pc', 'pc', 'km', 'Length', '3.085677581e13'],
  ['acre', 'acre', 'm²', 'Area', '4046.8564224'], ['ha', 'ha', 'm²', 'Area', '10000'],
  ['galus', 'gal (US)', 'L', 'Volume', '3.785411784'], ['galuk', 'gal (UK)', 'L', 'Volume', '4.54609'],
  ['oz', 'oz', 'g', 'Mass', '28.349523125'], ['lb', 'lb', 'kg', 'Mass', '0.45359237'],
  ['kmh', 'km/h', 'm/s', 'Speed', '5/18'],
  ['atm', 'atm', 'Pa', 'Pressure', '101325'], ['mmhg', 'mmHg', 'Pa', 'Pressure', '133.322387415'],
  ['psi', 'lbf/in²', 'kPa', 'Pressure', '6.894757293'], ['kgfcm', 'kgf/cm²', 'Pa', 'Pressure', '98066.5'],
  ['kgfm', 'kgf·m', 'J', 'Energy', '9.80665'], ['cal', 'cal', 'J', 'Energy', '4.184'],
  ['kwh', 'kWh', 'MJ', 'Energy', '3.6'], ['hp', 'hp', 'kW', 'Power', '0.745699871582'],
];
export const CONVERSIONS = PAIRS.flatMap(([id, from, to, group, f]) => [
  { id: `${id}>`, from, to, group, f }, { id: `${id}<`, from: to, to: from, group, f, inverse: true },
]).concat([
  { id: 'F>', from: '°F', to: '°C', group: 'Temperature', f: '5/9', offset: -32 },
  { id: 'F<', from: '°C', to: '°F', group: 'Temperature', f: '5/9', offset: -32, inverse: true },
]);
export const PREFIXES = { f: -15, p: -12, n: -9, 'µ': -6, m: -3, k: 3, M: 6, G: 9, T: 12, P: 15 };
