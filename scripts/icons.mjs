// Draws the app icon (a plus sign made of berries, with a leaf) and writes the PNG files.
// Run with: node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const BG = hex('#7E2704'), BERRY = hex('#D94701'), LIGHT = hex('#F5A078'), LEAF = hex('#92A87E');
const berries = [[0, 0], [0.17, 0], [-0.17, 0], [0, 0.17], [0, -0.17]].map(([x, y]) => [0.5 + x, 0.53 + y]);

function color(x, y) {
  for (const [cx, cy] of berries) {
    if (Math.hypot(x - cx + 0.028, y - cy + 0.03) < 0.022) return LIGHT;
    if (Math.hypot(x - cx, y - cy) < 0.088) return BERRY;
  }
  // Leaf: the overlap of two circles, tilted.
  const u = (x - 0.655) * 0.77 - (y - 0.265) * 0.64, v = (x - 0.655) * 0.64 + (y - 0.265) * 0.77;
  return Math.hypot(u, v - 0.09) < 0.145 && Math.hypot(u, v + 0.09) < 0.145 ? LEAF : BG;
}
function png(size) {
  const S = 4, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let j = 0, p = 0; j < size; j++) {
    raw[p++] = 0;
    for (let i = 0; i < size; i++) {
      const sum = [0, 0, 0];
      for (let a = 0; a < S * S; a++) color((i + ((a % S) + 0.5) / S) / size, (j + (Math.floor(a / S) + 0.5) / S) / size).forEach((c, k) => { sum[k] += c; });
      for (const c of sum) raw[p++] = Math.round(c / (S * S));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const size of [180, 192, 512]) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size));
