// Makes the page's still pictures from rendered frames: node website/tools/film/stills.mjs (repo root).
import sharp from 'sharp';

const IMG = 'website/public/img/';
const frame = (dir, p, count) =>
  `out/film/${dir}/${String(Math.round(p * (count - 1))).padStart(3, '0')}.png`;

/** A soft sky from one frame, for a product picture to stand on. */
async function sky(p, box, out, saturation) {
  const soft = await sharp(frame('W', p, 160))
    .extract(box)
    .resize(1200, 900, { fit: 'fill' })
    .blur(14)
    .toBuffer();
  await sharp(soft)
    .modulate({ saturation })
    .webp({ quality: 70 })
    .toFile(IMG + out);
}

await sky(0.33, { left: 0, top: 0, width: 900, height: 250 }, 'sky-dusk.webp', 1.15);
await sky(0.7, { left: 300, top: 0, width: 900, height: 330 }, 'sky-gold.webp', 1.1);
await sky(0.95, { left: 300, top: 0, width: 900, height: 200 }, 'sky-day.webp', 1.2);
await sharp(frame('W', 0, 160))
  .webp({ quality: 78 })
  .toFile(`${IMG}film-wide.webp`);
await sharp(frame('P', 0, 110))
  .webp({ quality: 76 })
  .toFile(`${IMG}film-tall.webp`);
await sharp('out/film/R/000.png').webp({ quality: 74 }).toFile(`${IMG}road.webp`);
