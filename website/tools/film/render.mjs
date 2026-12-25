// Renders the hero film's frames with this computer's graphics chip. Run from the repo root after
// `npm install --prefix out/film three@0.188 esbuild-wasm --ignore-scripts` (out/ is git-ignored):
//   node website/tools/film/render.mjs wide 1600 900 48 out/film/W 160
//   node website/tools/film/render.mjs tall 640 1280 40 out/film/P 110
//   node website/tools/film/render.mjs road 2000 1125 72 out/film/R 0.735,0.735
// The last value is a number of frames, or a list of moments between 0.0 and 1.0.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const [view, width, height, samples, dir, list] = process.argv.slice(2);
const work = path.resolve('out/film');
const esbuild = createRequire(path.join(work, 'x.js'))('esbuild-wasm');
await esbuild.build({
  entryPoints: ['website/tools/film/film.js'],
  bundle: true,
  format: 'iife',
  outfile: path.join(work, 'film.bundle.js'),
  nodePaths: [path.join(work, 'node_modules')],
  logLevel: 'error',
});
const font = fs.readFileSync('website/public/fonts/geist.woff2').toString('base64');
const page = path.join(work, 'film.html');
fs.writeFileSync(
  page,
  `<!doctype html><style>@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${font})}body{margin:0}</style><script src="film.bundle.js"></script>`,
);

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu'] });
const tab = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
tab.on('pageerror', (e) => console.error(e.message));
await tab.goto(pathToFileURL(page).href);
await tab.evaluate(
  async ([w, h, v]) => {
    window.film = await window.setup(w, h, v);
  },
  [Number(width), Number(height), view],
);
const times = /[.,]/.test(list)
  ? list.split(',').map(Number)
  : Array.from({ length: Number(list) }, (_, i) => i / (Number(list) - 1));
fs.mkdirSync(dir, { recursive: true });
for (const [i, time] of times.entries()) {
  const png = await tab.evaluate(
    async ([t, n]) => {
      await window.film.frame(t, n);
      return window.film.R.domElement.toDataURL('image/png');
    },
    [time, Number(samples)],
  );
  fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.png`), Buffer.from(png.slice(22), 'base64'));
}
await browser.close();
console.log(`${dir}: ${times.length} frames`);
