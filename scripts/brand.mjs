// Builds the LTI logo files for the site during each deploy (npm run build).
// Source: the high-resolution logo from LTI's previous website. If it can't be fetched,
// the build carries on and the site shows its text wordmark instead.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { processLogo } = require('../src/logo-process.js');

const SRC = process.env.LOGO_SOURCE_URL || 'https://img1.wsimg.com/isteam/ip/71caaa67-fb1e-4528-812d-0a9d2a771d50/blob.png';
const OUT = 'public/img/brand';

try {
  const { default: sharp } = await import('sharp');
  const res = await fetch(SRC, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`fetch ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const logo = processLogo(data, info.width, info.height);
  const dark = processLogo(data, info.width, info.height, { ink: [16, 31, 60] }); // navy wordmark for white backgrounds
  const raw = () => sharp(logo.data, { raw: { width: logo.width, height: logo.height, channels: 4 } });
  const rawDark = () => sharp(dark.data, { raw: { width: dark.width, height: dark.height, channels: 4 } });
  mkdirSync(OUT, { recursive: true });

  // Header/footer logo for navy backgrounds, 2x for a 56px display height.
  const light = await raw().resize({ height: 112, kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toBuffer({ resolveWithObject: true });
  writeFileSync(`${OUT}/lti-logo-light.webp`, light.data);
  const lightPng = await raw().resize({ height: 112, kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(`${OUT}/lti-logo-light.png`, lightPng);
  writeFileSync(`${OUT}/lti-logo-dark.webp`, await rawDark().resize({ height: 112, kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toBuffer());
  writeFileSync(`${OUT}/lti-logo-dark.png`, await rawDark().resize({ height: 112, kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer());

  // Emblem only: favicon and home-screen icon.
  const emblem = await raw().extract({ left: 0, top: 0, width: logo.split, height: logo.height }).png().toBuffer();
  const square = (size) => sharp(emblem).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } });
  writeFileSync(`${OUT}/favicon-64.png`, await square(64).png().toBuffer());
  writeFileSync(`${OUT}/apple-touch-icon.png`, await sharp(await square(150).png().toBuffer())
    .extend({ top: 15, bottom: 15, left: 15, right: 15, background: '#0B1F3A' }).flatten({ background: '#0B1F3A' }).png().toBuffer());

  const meta = { width: Math.round(light.info.width / 2), height: Math.round(light.info.height / 2), source: SRC, builtAt: new Date().toISOString() };
  writeFileSync(`${OUT}/brand.json`, JSON.stringify(meta, null, 2));
  console.log('LTI logo built:', meta);
} catch (err) {
  console.warn('LTI logo not built, the site will use its text wordmark:', err.message);
}
