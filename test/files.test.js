import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TRAYS, NAV, PAD } from '../public/js/keys.js';
import { TOKENS, TEMPLATES } from '../public/js/tokens.js';

const root = new URL('../public/', import.meta.url);
test('the service worker stores every published file', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const listed = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
  const actual = readdirSync(root, { recursive: true }).map((f) => `/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.\w+$/.test(f) && !['/sw.js', '/.DS_Store'].includes(f)).map((f) => (f === '/index.html' ? '/' : f)).sort();
  assert.deepEqual(listed, actual);
});
test('every key does something the parser knows', () => {
  const acts = [...Object.values(TRAYS).flatMap(([, keys]) => keys), ...NAV, ...PAD].map((k) => k[1]);
  for (const a of acts) {
    if (typeof a === 'object') assert.ok(TEMPLATES[a.t], a.t);
    else assert.ok(TOKENS.has(a) || /^:\w/.test(a), a);
  }
});
