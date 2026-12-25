// The hero film: a truck leaves the yard before dawn and the scroll drives it, forwards and back.
// The frames are stills in one file (tools/film), drawn to a canvas. Without this script, or under
// reduced motion, the page keeps its first still and the same words and dashboard in order.
import { scroll, animate, springValue, motionValue, transformValue } from './vendor/motion/motion.js';

const root = document.documentElement;
const story = document.querySelector('.story');
const nav = document.querySelector('.nav');
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** The film's frames: kept as small files, with only the ones near the scroll decoded. */
class Film {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.at = 0;
    this.dir = 1;
    this.drawn = '';
    this.run = 0;
  }

  async load(url) {
    const run = ++this.run;
    this.files = [];
    this.decoded?.forEach((b) => b.close());
    this.decoded = new Map();
    this.pending = new Set();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`film ${res.status}`);
    const reader = res.body.getReader();
    let buf = new Uint8Array(0);
    let head = null;
    let next = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (run !== this.run) return void reader.cancel();
      if (value) {
        const joined = new Uint8Array(buf.length + value.length);
        joined.set(buf);
        joined.set(value, buf.length);
        buf = joined;
      }
      let used = 0;
      if (!head && buf.length > 4) {
        const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true);
        if (buf.length >= 4 + len) {
          head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len)));
          this.count = head.count;
          used = 4 + len;
        }
      }
      while (head && next < head.order.length && buf.length - used >= head.sizes[next]) {
        this.files[head.order[next]] = new Blob([buf.slice(used, used + head.sizes[next])], {
          type: 'image/webp',
        });
        used += head.sizes[next];
        next += 1;
      }
      if (used) {
        buf = buf.slice(used);
        this.want();
      }
      if (done) return;
    }
  }

  seek(p) {
    const at = clamp01(p) * ((this.count ?? 1) - 1);
    if (at !== this.at) this.dir = at > this.at ? 1 : -1;
    this.at = at;
    if (!this.count) return;
    this.want();
    this.draw();
    // at rest the film stands on one whole frame, never between two
    clearTimeout(this.rest);
    this.rest = setTimeout(() => {
      const from = this.at;
      animate(from, Math.round(from), {
        duration: 0.18,
        onUpdate: (v) => {
          if (Math.abs(this.at - v) > 0.6) return;
          this.at = v;
          this.draw();
        },
      });
    }, 90);
  }

  /** The nearest frame that has arrived, so an early scroll shows a coarse film and not a gap. */
  nearest(i, store) {
    for (let d = 0; d < this.count; d += 1) {
      if (i - d >= 0 && (store === this.files ? store[i - d] : store.has(i - d))) return i - d;
      if (i + d < this.count && (store === this.files ? store[i + d] : store.has(i + d))) return i + d;
    }
    return -1;
  }

  want() {
    const i = Math.floor(this.at);
    for (let k = -2; k <= 10; k += 1) {
      const n = i + k * this.dir;
      if (n < 0 || n >= this.count) continue;
      const f = this.files[n] ? n : k === 0 ? this.nearest(n, this.files) : -1;
      if (f < 0 || this.decoded.has(f) || this.pending.has(f) || this.pending.size > 5) continue;
      this.pending.add(f);
      const { run } = this;
      createImageBitmap(this.files[f]).then((bitmap) => {
        if (run !== this.run) return bitmap.close();
        this.pending.delete(f);
        this.decoded.set(f, bitmap);
        for (const key of this.decoded.keys()) {
          if (this.decoded.size <= 20) break;
          if (Math.abs(key - this.at) > 11) {
            this.decoded.get(key).close();
            this.decoded.delete(key);
          }
        }
        this.want();
        this.draw();
      });
    }
  }

  draw() {
    if (!this.count || !this.decoded.size) return;
    const { canvas, ctx } = this;
    const i = this.nearest(Math.floor(this.at), this.decoded);
    const near = this.decoded.has(i + 1) && i === Math.floor(this.at) ? this.at - i : 0;
    const blend = clamp01((near - 0.3) / 0.4);
    const key = `${i}:${blend.toFixed(2)}:${canvas.width}x${canvas.height}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.paint(this.decoded.get(i), 1);
    if (blend > 0.02) this.paint(this.decoded.get(i + 1), blend);
    ctx.globalAlpha = 1;
    canvas.dataset.on = '';
  }

  paint(img, alpha) {
    const { width: w, height: h } = this.canvas;
    const s = Math.max(w / img.width, h / img.height);
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(
      img,
      (w - img.width * s) * 0.3,
      (h - img.height * s) / 2,
      img.width * s,
      img.height * s,
    );
  }
}

function play() {
  const $ = (s) => story.querySelector(s);
  const film = new Film($('.story__film'));
  const hero = $('.story__hero');
  const screen = $('.story__screen');
  const veil = $('.story__veil');
  const shade = $('.story__shade');
  const bar = $('.story__bar i');
  const beats = [...story.querySelectorAll('.story__beat')].map((el) => ({
    el,
    from: Number(el.dataset.from),
    to: Number(el.dataset.to),
  }));
  const FILM_END = 0.86;

  const tall = matchMedia('(max-aspect-ratio: 9/10)');
  const size = () => {
    const box = film.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cap = Math.min(1, 2200 / (Math.max(box.width, box.height) * dpr));
    film.canvas.width = Math.round(box.width * dpr * cap);
    film.canvas.height = Math.round(box.height * dpr * cap);
    film.ctx.imageSmoothingQuality = 'high';
    film.drawn = '';
    film.draw();
  };
  const load = () =>
    film.load(tall.matches ? 'film/tall.film' : 'film/wide.film').catch(() => {
      // the first still stays; the words and the dashboard still follow the scroll
    });

  const render = (s) => {
    film.seek(s / FILM_END);
    const out = clamp01((s - 0.05) / 0.075);
    hero.style.opacity = 1 - out;
    hero.style.transform = `translate3d(0, ${-56 * out}px, 0)`;
    hero.style.pointerEvents = out > 0.6 ? 'none' : '';
    for (const { el, from, to } of beats) {
      const a = clamp01((s - from) / 0.035);
      const b = clamp01((s - to + 0.035) / 0.035);
      const show = a * (1 - b);
      el.style.opacity = show;
      el.style.transform = `translate3d(0, ${(1 - a) * 44 - b * 32}px, 0)`;
    }
    shade.style.setProperty('--side', 1 - out);
    shade.style.opacity = 1 - clamp01((s - 0.52) / 0.07);
    veil.style.opacity = clamp01((s - 0.76) / 0.09);
    const up = 1 - (1 - clamp01((s - 0.76) / 0.16)) ** 3;
    screen.style.opacity = clamp01((s - 0.76) / 0.02);
    screen.style.transform = `perspective(1600px) translate3d(0, ${(1 - up) * 62}vh, 0) rotateX(${(1 - up) * 22}deg) scale(${0.86 + 0.14 * up})`;
    bar.style.transform = `scaleX(${clamp01(s / 0.92)})`;
    nav.classList.toggle('nav--film', s < 0.56);
    nav.classList.toggle('nav--day', s >= 0.56 && s < 0.8);
  };

  const raw = motionValue(0);
  const smooth = springValue(raw, { stiffness: 130, damping: 30, mass: 0.7, restDelta: 0.0002 });
  smooth.on('change', render);
  scroll((p) => raw.set(p), { target: story, offset: ['start start', 'end end'] });
  render(0);
  const box = story.getBoundingClientRect();
  const start = clamp01(-box.top / Math.max(1, box.height - innerHeight));
  if (start > 0) {
    raw.jump(start);
    smooth.jump(start);
    render(start);
  }

  // a link inside the opening words is only on screen at the start of the film
  hero.addEventListener('focusin', () => {
    if (raw.get() > 0.06) scrollTo({ top: 0, behavior: 'instant' });
  });

  size();
  new ResizeObserver(size).observe(film.canvas);
  tall.addEventListener('change', load);
  if (document.readyState === 'complete') load();
  else addEventListener('load', load, { once: true });
}

/** The product pictures settle into their frames as they come up the page. */
function settle() {
  for (const el of document.querySelectorAll('[data-settle]')) {
    scroll(animate(el, { scale: [0.93, 1], y: [48, 0] }, { ease: 'easeOut' }), {
      target: el.parentElement,
      offset: ['start end', 'start 0.35'],
    });
  }
  const last = document.querySelector('.finale__still');
  if (last) {
    const y = motionValue(0);
    const shift = transformValue(() => `translate3d(0, ${(y.get() - 0.5) * 9}%, 0) scale(1.1)`);
    shift.on('change', (v) => (last.style.transform = v));
    scroll((p) => y.set(p), { target: last.parentElement, offset: ['start end', 'end start'] });
  }
}

if (story && root.classList.contains('film')) {
  play();
  settle();
}
