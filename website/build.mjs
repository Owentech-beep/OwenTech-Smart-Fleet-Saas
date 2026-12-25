// Builds the public website into dist/: copies public/, then fills the two addresses into src/*.html.
// The addresses come from site.config.json, or from SITE_APP_URL and SITE_URL when a host sets them.
// `--release` refuses to build a site that still points at this computer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const release = process.argv.includes('--release');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

function address(name, value, required) {
  if (!value) {
    if (required) throw new Error(`${name} is empty. Set it in site.config.json.`);
    return '';
  }
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error(`${name} must be a web address.`);
  if (release && (url.protocol !== 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new Error(`${name} is ${value}. A release needs the public https address.`);
  }
  return url.href.replace(/\/$/, '');
}

const appUrl = address('appUrl', process.env.SITE_APP_URL || config.appUrl, true);
const siteUrl = address('siteUrl', process.env.SITE_URL || config.siteUrl, release);

// Absolute addresses only exist once the site has one: search engines and link previews need them.
const head = siteUrl
  ? [
      `<link rel="canonical" href="${siteUrl}/">`,
      `<meta property="og:url" content="${siteUrl}/">`,
      `<meta property="og:image" content="${siteUrl}/share.jpg">`,
    ].join('\n')
  : '<meta property="og:image" content="share.jpg">\n<meta name="robots" content="noindex">';

const map = fs.readFileSync(path.join(ROOT, 'src/partials/map.svg'), 'utf8').trim();

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
for (const file of fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.html'))) {
  const html = fs
    .readFileSync(path.join(ROOT, 'src', file), 'utf8')
    .replaceAll('{{APP_URL}}', appUrl)
    .replaceAll('{{SITE_HEAD}}', head)
    .replaceAll('{{MAP}}', map);
  const left = html.match(/\{\{[A-Z_]+\}\}/);
  if (left) throw new Error(`${file} still holds ${left[0]}.`);
  fs.writeFileSync(path.join(DIST, file), html);
}
console.log(`website/dist built. Sign-in and sign-up go to ${appUrl}.`);
