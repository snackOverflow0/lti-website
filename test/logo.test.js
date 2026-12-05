'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { processLogo } = require('../src/logo-process');

// Synthetic logo: white canvas, a navy ring with white letters inside on the left, navy text bars on the right.
function makeLogo() {
  const W = 300, H = 120, px = Buffer.alloc(W * H * 4, 255);
  const set = (x, y, c) => { const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const navy = [20, 35, 70], gold = [200, 160, 60];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 60, y - 60);
    if (d < 45 && d > 30) set(x, y, navy);       // ring
    if (d < 45 && d > 30 && x > 55 && x < 65 && y >= 20 && y <= 25) set(x, y, [255, 255, 255]); // white letter inside the ring
    if (d <= 30) set(x, y, gold);                // globe/star
    if (x > 130 && x < 290 && ((y > 30 && y < 45) || (y > 55 && y < 70) || (y > 80 && y < 95))) set(x, y, navy); // wordmark lines
  }
  return { px, W, H };
}

test('logo: outside white removed, ring letters kept, wordmark turned light', () => {
  const { px, W, H } = makeLogo();
  const out = processLogo(px, W, H, { pad: 4 });
  const A = (x, y) => out.data[(y * out.width + x) * 4 + 3];
  const C = (x, y) => [...out.data.subarray((y * out.width + x) * 4, (y * out.width + x) * 4 + 3)];
  // crop starts 4px before the ring (x=15 -> 11)
  const ox = 15 - 4, oy = 15 - 4;
  assert.ok(out.split + ox > 100 && out.split + ox < 135, `split ${out.split + ox}`);
  assert.strictEqual(A(0, 0), 0, 'corner is transparent');
  assert.strictEqual(A(60 - ox, 22 - oy), 255, 'white letter inside the ring stays opaque');
  assert.deepStrictEqual(C(60 - ox, 22 - oy), [255, 255, 255]);
  assert.deepStrictEqual(C(60 - ox, 60 - oy), [200, 160, 60], 'globe keeps its colour');
  assert.strictEqual(A(200 - ox, 37 - oy) > 230, true, 'wordmark ink opaque');
  assert.deepStrictEqual(C(200 - ox, 37 - oy), [234, 239, 244], 'wordmark recoloured light');
  assert.strictEqual(A(200 - ox, 50 - oy), 0, 'space between wordmark lines transparent');
});
