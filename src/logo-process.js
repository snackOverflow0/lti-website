'use strict';
// Turns the LTI logo (emblem + navy wordmark on white) into a version for navy backgrounds:
// - the white around the emblem is removed by flood fill from the edges, so the white letters
//   inside the compass ring stay;
// - the navy wordmark becomes light ink on transparent;
// - the emblem keeps its colours.
// Works on raw RGBA pixels so it can be tested without an image library.

function bounds(px, W, H) {
  const ink = (i) => px[i + 3] > 40 && Math.min(px[i], px[i + 1], px[i + 2]) < 170;
  const col = new Uint32Array(W), row = new Uint32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink((y * W + x) * 4)) { col[x]++; row[y]++; }
  const first = (a) => a.findIndex((v) => v > 3);
  const last = (a) => a.length - 1 - [...a].reverse().findIndex((v) => v > 3);
  const x0 = first(col), x1 = last(col), y0 = first(row), y1 = last(row);
  if (x0 < 0 || y0 < 0) throw new Error('logo: no ink found');
  // The emblem/wordmark split: the emptiest column run between 25% and 60% of the ink width.
  let split = -1, best = Infinity;
  const from = Math.floor(x0 + (x1 - x0) * 0.25), to = Math.floor(x0 + (x1 - x0) * 0.6);
  for (let x = from; x <= to; x++) if (col[x] < best) { best = col[x]; split = x; }
  return { x0, y0, x1, y1, split };
}

function processLogo(px, W, H, { pad = 6, ink = [234, 239, 244] } = {}) {
  const b = bounds(px, W, H);
  const X0 = Math.max(0, b.x0 - pad), Y0 = Math.max(0, b.y0 - pad);
  const X1 = Math.min(W - 1, b.x1 + pad), Y1 = Math.min(H - 1, b.y1 + pad);
  const CW = X1 - X0 + 1, CH = Y1 - Y0 + 1, SPLIT = b.split - X0, N = CW * CH;
  const at = (p) => (((p / CW) | 0) + Y0) * W * 4 + ((p % CW) + X0) * 4;
  const white = (p) => {
    const i = at(p);
    if (px[i + 3] < 40) return true;
    const mn = Math.min(px[i], px[i + 1], px[i + 2]), mx = Math.max(px[i], px[i + 1], px[i + 2]);
    return mn > 205 && mx - mn < 40;
  };
  // Flood fill the outside background.
  const bg = new Uint8Array(N), q = new Int32Array(N); let h = 0, t = 0;
  const push = (p) => { if (!bg[p] && white(p)) { bg[p] = 1; q[t++] = p; } };
  for (let x = 0; x < CW; x++) { push(x); push((CH - 1) * CW + x); }
  for (let y = 0; y < CH; y++) { push(y * CW); push(y * CW + CW - 1); }
  while (h < t) {
    const p = q[h++], x = p % CW, y = (p / CW) | 0;
    if (x > 0) push(p - 1); if (x < CW - 1) push(p + 1);
    if (y > 0) push(p - CW); if (y < CH - 1) push(p + CW);
  }
  const out = Buffer.alloc(N * 4);
  for (let p = 0; p < N; p++) {
    const i = at(p), o = p * 4, x = p % CW, y = (p / CW) | 0;
    const r = px[i], g = px[i + 1], bl = px[i + 2], a = px[i + 3] / 255;
    if (x >= SPLIT) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
      const alpha = Math.max(0, Math.min(1, (0.93 - lum) / 0.75)) * a;
      out[o] = ink[0]; out[o + 1] = ink[1]; out[o + 2] = ink[2]; out[o + 3] = Math.round(alpha * 255);
    } else if (!bg[p]) {
      let nb = 0;
      if (x > 0 && bg[p - 1]) nb++; if (x < CW - 1 && bg[p + 1]) nb++;
      if (y > 0 && bg[p - CW]) nb++; if (y < CH - 1 && bg[p + CW]) nb++;
      const mn = Math.min(r, g, bl) / 255; let alpha = a;
      if (nb > 0 && mn > 0.6) alpha *= Math.max(0, (1 - mn) / 0.4);
      out[o] = r; out[o + 1] = g; out[o + 2] = bl; out[o + 3] = Math.round(alpha * 255);
    }
  }
  return { data: out, width: CW, height: CH, split: SPLIT };
}

module.exports = { processLogo, bounds };
