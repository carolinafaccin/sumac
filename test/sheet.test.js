import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { compute, shift } = await import('../public/js/apps/sheet.js');

test('spreadsheet formulas', () => {
  const v = compute({ A1: ['5'], A2: ['7'], A3: ['Sum(', '@A1', ':', '@A2', ')'], B1: ['Sum(', '@C1', ':', '@C9', ')'], C1: [], D1: ['@D2'], D2: ['@D1'] }, { vars: {} });
  assert.equal(v.get('A3').x, 12);
  assert.equal(v.get('B1').x, 0);
  assert.ok(v.get('D1') instanceof Error);
});
test('copied formulas move their references', () => {
  assert.deepEqual(shift(['@A1', '+', '@$A$1'], 1, 1), ['@B2', '+', '@$A$1']);
  assert.throws(() => shift(['@A1'], -1, 0));
});
