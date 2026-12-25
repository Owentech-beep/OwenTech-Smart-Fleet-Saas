# SmartFleet public website

A small static site, separate from the app: its own build and its own hosting. It has no database,
no tenant data, no cookies, no forms and no third-party requests. It links to the app's sign-in and
sign-up pages.

```
npm run preview    # build, then http://localhost:4100
npm run release    # build for hosting; refuses addresses that are not public https
```

No `npm install` is needed. The result is `dist/`: any static host can serve that folder.

## Before it goes live

1. Set `appUrl` (the app) and `siteUrl` (this site) in `site.config.json`, or `SITE_APP_URL` and
   `SITE_URL` on the host. Until `siteUrl` is set the page asks search engines not to list it.
2. Still to come, when Owen decides: public prices, a contact or demo route, and privacy and terms pages.

## Rules for the words and pictures

- Claim only what works in the app today. When a milestone ships, add it to `src/index.html` and
  update the "Questions hauliers ask" answers, which say what isn't built yet.
- The screens are the real app holding a made-up company's records, labelled "Sample data". Never
  use a real customer's screen, name or figure, and never invent a quote or a customer.

## What is where

- `src/index.html` the page, `public/site.css` SmartFleet's colours and pictures
- `public/story.js` the scroll story: Motion (`public/vendor/motion`, MIT, the library once called
  Framer Motion) turns the scroll into film time. Under reduced motion, or without scripts, the page
  shows one still and the same words
- `public/film/` the film, one file for wide screens and one for phones; it loads after the page
- `public/img/` product screens and film stills (WebP) and the sharing image
- `public/assets/` layout and motion files from the design kit "tasteskill" (MIT, `LICENSE` beside
  them), unedited: change `site.css` instead
- `public/fonts/` Geist and IBM Plex Sans Condensed (SIL Open Font License, texts beside them)
- `tools/art.tsx` exports the map outline from the app's own drawing
- `tools/film/` the film's source: a 3D truck, yard, port and road drawn with Three.js. It is computer
  made, not footage of a real truck, maker or place

## Changing the film

`tools/film/render.mjs` says how to render the frames (about ten minutes). Then:

```
node website/tools/film/pack.mjs out/film/W website/public/film/wide.film 62
node website/tools/film/pack.mjs out/film/P website/public/film/tall.film 56
node website/tools/film/stills.mjs
```

A clip from elsewhere (Higgsfield, or a real shoot) works the same way: cut it into PNG frames with
`ffmpeg -i clip.mp4 -vf fps=20 out/film/W/%03d.png`, then pack them. One slow shot without cuts scrubs best.
