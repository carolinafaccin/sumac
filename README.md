# Sumac

A scientific calculator for the phone, with textbook input and exact results. It runs in the browser, installs on the home screen and works offline. The name joins *sum* and *AC*; sumac is also a shrub with red berries, hence the icon.

## What it does

| App | What it is for |
| --- | --- |
| Calculate | Fractions, roots, powers, logarithms, trigonometry, derivatives, integrals, sums, products, permutations, remainders, angles in degrees, minutes and seconds |
| Complex | Rectangular and polar forms, modulus, argument, conjugate |
| Equation | Linear systems with 2 to 4 unknowns, polynomials of degree 2 to 4, and a numerical solver for any equation |
| Inequality | Polynomial inequalities of degree 2 to 4 |
| Table | Values of f(x) and g(x), which can also be used in other calculations |
| Statistics | One and two variables, frequencies, seven regression models |
| Distribution | Normal, inverse normal, binomial and Poisson |
| Spreadsheet | 5 columns by 45 rows, with formulas, ranges and relative references |
| Matrix, Vector | Up to 4 × 4 matrices and 3 dimensions |
| Base-N | Binary, octal, decimal and hexadecimal, 32 bits, with logic operations |
| Ratio | The missing term of a proportion |
| Chance and circle | Dice, coins and the unit circle |

Results stay exact when they can: √8 is shown as 2√2 and sin 60° as √3/2. The *Form* key shows the same result as a decimal, mixed fraction, recurring decimal, prime factors, engineering notation, or degrees, minutes and seconds. The catalog has 30 physical constants (CODATA 2022) and 44 unit conversions.

## Install on a phone

Open the published address, then choose *Add to Home Screen* in the Share menu (iPhone, Safari) or *Install app* in the browser menu (Android, Chrome).

## Privacy

Everything is worked out and stored on the device. There are no accounts, cookies, analytics or requests to other services.

## Run

It needs Node 22 or later to run the tests and [Wrangler](https://developers.cloudflare.com/workers/wrangler/) to serve the site. There are no dependencies and no build step.

```
npm test         # engine, editor, spreadsheet and file checks
npm run dev      # http://localhost:8787
npm run deploy   # publishes public/ to Cloudflare Workers
```

Every push to `main` also publishes the site, through Cloudflare Workers Builds.

## Layout

| Path | What it is |
| --- | --- |
| `public/js/exact.js`, `num.js` | Exact numbers (fractions, square roots, multiples of π) and the values built on them |
| `public/js/tokens.js`, `parse.js`, `evaluate.js` | From what was typed to a value |
| `public/js/calculus.js`, `solvers.js`, `stats.js`, `basen.js` | Numerical methods |
| `public/js/editor.js`, `render.js`, `format.js` | Editing and drawing in textbook notation |
| `public/js/apps/` | The screens |
| `public/sw.js` | Offline support; a test checks that it lists every file |
| `scripts/icons.mjs` | Draws the icons |

## Limits

Numbers that are not exact are double-precision floating point, shown with 10 digits. Integrals, derivatives and the solver are numerical and can fail near discontinuities. Check any result that matters by other means.

Sumac is an independent project, not affiliated with or endorsed by any calculator maker.

## License

GPL-3.0. See `LICENSE`, and `ACKNOWLEDGMENTS.md` for authorship and tools.
