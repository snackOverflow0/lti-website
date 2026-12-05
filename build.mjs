// Bundles the React islands (islands/main.jsx) into public/js/islands/ with code splitting.
// Render runs this on every deploy (npm run build). Output is not committed.
import { build } from 'esbuild';
import { rmSync } from 'node:fs';

rmSync('public/js/islands', { recursive: true, force: true });
await build({
  entryPoints: { main: 'islands/main.jsx' },
  bundle: true,
  splitting: true,
  format: 'esm',
  outdir: 'public/js/islands',
  entryNames: '[name]',
  chunkNames: 'chunks/[name]-[hash]',
  assetNames: 'assets/[name]-[hash]',
  jsx: 'automatic',
  minify: true,
  sourcemap: false,
  target: ['es2020', 'chrome100', 'safari15', 'firefox100'],
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'linked',
  loader: { '.css': 'empty' }, // component CSS ships in islands.css below
  logLevel: 'info',
});

await build({
  entryPoints: { islands: 'islands/islands.css' },
  bundle: true,
  outdir: 'public/js/islands',
  minify: true,
  logLevel: 'info',
});
