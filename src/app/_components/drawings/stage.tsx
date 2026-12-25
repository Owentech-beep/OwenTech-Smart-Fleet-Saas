// The hero stage and the small record drawing (blueprint §9.12, §9.14), built on the elevations.
// This is the slot the later 3D view swaps into: same box, same 16:7 stage, same `units` input.
// The SVG is decoration with a text alternative built from the same data; the identifier itself is
// HTML outside the stage, never painted into the drawing. Plain SVG: server and client safe.
import type { ReactNode } from 'react';
import { elevation, type Tone } from './elevations';
import type { DrawnUnit } from './units';

/** How much of the stage's height and width a drawing may fill (§9.12). */
const FILL_H = 0.7;
const FILL_W = 0.88;
/** Space between coupled units (from M3, combinations). */
const COUPLING_GAP = 2;

function compose(units: DrawnUnit[], tone: (u: DrawnUnit) => Tone) {
  let x = 0;
  const parts = units.map((u, i) => {
    const e = elevation(u, tone(u));
    const at = x;
    x += e.length + COUPLING_GAP;
    return { key: `${i}-${u.kind}-${u.type}`, at, e };
  });
  const length = Math.max(0, x - COUPLING_GAP);
  const height = Math.max(0, ...parts.map((p) => p.e.height));
  return { parts, length, height };
}

/**
 * The hero stage (§9.12): `radius-tile`, a fixed 16:7 box (min 200, max 320 px tall) with the
 * drawing standing on a `track` floor with a soft shadow under the wheels. The drawing is fitted to
 * the stage, so a short truck-tractor fills it as well as a long interlink does; units drawn
 * together share one scale. `label` is the text alternative, e.g. "Side view
 * drawing: truck-tractor ND 123-456".
 */
export function HeroStage({ units, label }: { units: DrawnUnit[]; label: string }) {
  const { parts, length, height } = compose(units, (u) => (u.current ? 'current' : 'neutral'));
  const w = Math.max(length / FILL_W, ((height / FILL_H) * 16) / 7);
  const h = (w * 7) / 16;
  const ground = h * 0.86;
  const x0 = (w - length) / 2;
  return (
    <StageBox>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="xMidYMax meet"
        className="absolute inset-0 size-full"
      >
        <rect x={-w} y={ground - h * 0.03} width={w * 3} height={h} className="fill-track" />
        <ellipse cx={w / 2} cy={ground} rx={length / 2 + 2} ry={h * 0.022} className="fill-art-shadow" />
        {parts.map((p) => (
          <g key={p.key} transform={`translate(${x0 + p.at} ${ground})`}>
            {p.e.node}
          </g>
        ))}
      </svg>
    </StageBox>
  );
}

/** The stage's box, shared by the drawing, the empty state and the loading skeleton (no shift). */
export function StageBox({ children, className = 'bg-band' }: { children?: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-tile relative aspect-[16/7] max-h-80 min-h-50 w-full overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * No record to draw (§9.10): the stage shows a dashed `line-strong` outline of the slot, not a
 * drawing, with the sentence inside.
 */
export function EmptyStage({ children }: { children: ReactNode }) {
  return (
    <StageBox className="border-line-strong border border-dashed">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-pretty">
        {children}
      </div>
    </StageBox>
  );
}

/**
 * A record's drawing at small scale (§9.14, §9.5), fitted to its own bounds. Decorative: the item
 * beside it names the record and its type.
 */
export function RecordDrawing({
  units,
  tone = 'neutral',
  className = 'h-full w-full',
}: {
  units: DrawnUnit[];
  tone?: Tone;
  className?: string;
}) {
  const { parts, length, height } = compose(units, () => tone);
  const pad = 3;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`${-pad} ${-height - pad} ${length + pad * 2} ${height + pad * 2}`}
      preserveAspectRatio="xMidYMax meet"
      className={className}
    >
      {parts.map((p) => (
        <g key={p.key} transform={`translate(${p.at} 0)`}>
          {p.e.node}
        </g>
      ))}
    </svg>
  );
}
