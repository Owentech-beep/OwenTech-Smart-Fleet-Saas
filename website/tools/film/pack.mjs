// Packs rendered frames into one file the page can stream: coarse frames first, then the ones between.
// node website/tools/film/pack.mjs <folder of png frames> <out.film> <quality>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [dir, out, quality = '60'] = process.argv.slice(2);
const names = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.png'))
  .sort();
const count = names.length;
const order = [];
for (const step of [16, 8, 4, 2, 1]) {
  for (let i = 0; i < count; i += step) if (!order.includes(i)) order.push(i);
}
const pack = (i) =>
  sharp(path.join(dir, names[i]))
    .webp({ quality: Number(quality), effort: 5, smartSubsample: true })
    .toBuffer();
const files = [];
for (let k = 0; k < count; k += 8) files.push(...(await Promise.all(order.slice(k, k + 8).map(pack))));
const head = Buffer.from(JSON.stringify({ count, order, sizes: files.map((f) => f.length) }));
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
fs.writeFileSync(out, Buffer.concat([size, head, ...files]));
console.log(`${out}: ${count} frames, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
