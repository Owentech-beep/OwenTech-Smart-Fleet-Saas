// Exports the app's own map outline for the website, so both show the same country.
// Run from the repository root after a drawing changes: npx tsx website/tools/art.tsx
// It writes website/src/partials/map.svg, which is committed; the website's build never reads the app.
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LESOTHO, SA_OUTLINE } from '../../src/app/_components/map/sa-outline';

// tsx compiles the app's JSX to React.createElement, and the app's files don't import React.
Object.assign(globalThis, { React });

// The seven terminals the app offers, at their cities. Labels are placed by hand to stay clear.
const PLACES = [
  { name: 'Johannesburg', note: 'City Deep', lon: 28.08, lat: -26.23, dx: -14, dy: -4, end: true },
  { name: 'Richards Bay', note: '', lon: 32.05, lat: -28.8, dx: -14, dy: 5, end: true },
  { name: 'Durban', note: 'Pier 1 and Pier 2', lon: 31.02, lat: -29.88, dx: 14, dy: 12, end: false },
  {
    name: 'Gqeberha',
    note: 'Ngqura and Port Elizabeth',
    lon: 25.65,
    lat: -33.88,
    dx: 14,
    dy: 16,
    end: false,
  },
  { name: 'Cape Town', note: '', lon: 18.44, lat: -33.91, dx: 14, dy: -6, end: false },
];
const K = Math.cos((28.5 * Math.PI) / 180);
const at = (lon: number, lat: number) => [(lon - 16.3) * K * 40, (-22.1 - lat) * 40] as const;
const ring = (points: readonly (readonly [number, number])[]) =>
  `M${points
    .map(([lon, lat]) =>
      at(lon, lat)
        .map((n) => n.toFixed(1))
        .join(' '),
    )
    .join('L')}Z`;

fs.mkdirSync('website/src/partials', { recursive: true });
fs.writeFileSync(
  'website/src/partials/map.svg',
  renderToStaticMarkup(
    <svg
      className="sa-map"
      viewBox="-16 -16 680 560"
      role="img"
      aria-label="Schematic map of South Africa with the container terminals in Johannesburg, Richards Bay, Durban, Gqeberha and Cape Town"
    >
      <path d={ring(SA_OUTLINE) + ring(LESOTHO)} fillRule="evenodd" />
      {PLACES.map((p) => {
        const [x, y] = at(p.lon, p.lat);
        const anchor = { x: x + p.dx, textAnchor: p.end ? ('end' as const) : undefined };
        return (
          <g key={p.name}>
            <rect x={x - 7} y={y - 7} width={14} height={14} rx={4} />
            <text {...anchor} y={y + p.dy}>
              {p.name}
            </text>
            {p.note ? (
              <text {...anchor} y={y + p.dy + 18} className="sa-map__note">
                {p.note}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>,
  ) + '\n',
);
console.log('Wrote map.svg');
