// Downloads the homepage hero video during each deploy (npm run build), so it is served from the site itself.
// Footage: "Serene Drone View of Ship on Danube River" by TP Motion on Pexels (Pexels licence: free to use).
// If a download fails, the hero shows a still photo instead.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

const OUT = 'public/video';
const FILES = [
  { file: 'danube-1920.mp4', url: 'https://videos.pexels.com/video-files/33007295/14066491_1920_1080_25fps.mp4', media: '(min-width: 1400px)' },
  { file: 'danube-1280.mp4', url: 'https://videos.pexels.com/video-files/33007295/14066490_1280_720_25fps.mp4' },
];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const done = [];
for (const f of FILES) {
  try {
    const res = await fetch(f.url, { signal: AbortSignal.timeout(90000), headers: { 'User-Agent': 'Mozilla/5.0 (LTI website build)' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100000) throw new Error(`file too small (${buf.length} bytes)`);
    writeFileSync(`${OUT}/${f.file}`, buf);
    done.push({ file: f.file, media: f.media || '', bytes: buf.length });
    console.log(`Hero video ${f.file}: ${(buf.length / 1048576).toFixed(1)} MB`);
  } catch (err) {
    console.warn(`Hero video ${f.file} not downloaded:`, err.message);
  }
}
if (done.length) {
  // Smaller file last, so it's the fallback when the media query doesn't match.
  writeFileSync(`${OUT}/media.json`, JSON.stringify({ files: done, credit: 'TP Motion / Pexels', builtAt: new Date().toISOString() }, null, 2));
} else {
  console.warn('No hero video; the homepage will use a photo.');
}
