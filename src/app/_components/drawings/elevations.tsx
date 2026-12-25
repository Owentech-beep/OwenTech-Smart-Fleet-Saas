// Side elevations of every recorded vehicle and trailer type (blueprint §9.12), authored in-house:
// original geometry, no third-party asset. Neutral on purpose: no logo, livery, number plate,
// person or cargo, and no body that isn't implied by the recorded type (a rigid's body isn't
// recorded, so it is drawn as a plain deck). Orange marks the unit the page is about; it is never
// a claim about the vehicle's paint.
//
// One scale for every type: 1 unit = 1 dm (10 units = 1 m), so units drawn together keep their
// proportions. Each elevation is drawn facing left, its front at x = 0 and the ground at y = 0 (up
// is negative y). Flat fills with translucent light and shade, no gradients (their ids would clash
// between drawings on one page). Plain SVG, no hooks: renders on the server and the client.
import type { ReactNode } from 'react';
import type { TrailerType } from '@/domain/master-data';
import { USUAL_AXLES, type DrawnUnit } from './units';

/** How a drawing is painted (§9.12): the unit the page is about, or any other unit. */
export type Tone = 'current' | 'neutral';

const BODY: Record<Tone, string> = { current: 'fill-accent', neutral: 'fill-art-body' };
const SHADE = 'fill-black/15';
const LIGHT = 'fill-white/25';
/** Panel seams: a hairline of shade, whatever the drawing's scale. */
const SEAM = 'fill-none stroke-black/25 [stroke-width:1]';
const NS = { vectorEffect: 'non-scaling-stroke' } as const;

export interface Elevation {
  /** Overall length and height in dm. */
  length: number;
  height: number;
  node: ReactNode;
}

const WHEEL_R = 5.2;

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} ${-WHEEL_R})`}>
      <circle r={WHEEL_R} className="fill-art-tyre" />
      <circle r={3.3} className="fill-art-metal" />
      <circle r={2.8} className="fill-art-rim" />
      {/* Wheel nuts: one dashed ring of eight dots. */}
      <circle
        r={1.9}
        className="stroke-art-frame fill-none"
        strokeWidth={0.5}
        strokeLinecap="round"
        strokeDasharray="0.01 1.482"
      />
      <circle r={1} className="fill-art-frame" />
    </g>
  );
}

/** A curved guard over a wheel. */
function Mudguard({ x }: { x: number }) {
  return (
    <path
      d={`M${x - 6.4} -6 A6.45 6.45 0 0 1 ${x + 6.4} -6`}
      className="stroke-art-tyre fill-none"
      strokeWidth={0.9}
      strokeLinecap="round"
    />
  );
}

/** A rear axle group: `n` axles, the last one `fromRear` dm before `rear`, never in front of `minX`. */
function axleGroup(n: number, rear: number, fromRear: number, minX: number): number[] {
  const last = rear - fromRear;
  const spacing = n > 1 ? Math.min(13.6, (last - minX) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => last - (n - 1 - i) * spacing);
}

/** Landing legs, folded down, at `x`. */
function LandingLegs({ x, top }: { x: number; top: number }) {
  return (
    <g>
      <rect x={x - 0.4} y={top - 2.5} width={2.6} height={6.5} className="fill-art-frame" />
      <rect x={x} y={top + 3} width={1.8} height={-top - 4} className="fill-art-metal" />
      <rect x={x - 1.6} y={-1.2} width={5} height={1.2} rx={0.4} className="fill-art-frame" />
    </g>
  );
}

/** The rails between the landing legs and the wheels. */
function SideGuard({ x0, x1 }: { x0: number; x1: number }) {
  if (x1 - x0 < 10) return null;
  return (
    <g className="fill-art-metal">
      <rect x={x0} y={-9.4} width={x1 - x0} height={0.9} rx={0.3} />
      <rect x={x0} y={-6.6} width={x1 - x0} height={0.9} rx={0.3} />
      <rect x={x0 + 2} y={-11} width={0.8} height={5.4} />
      <rect x={x1 - 2.8} y={-11} width={0.8} height={5.4} />
    </g>
  );
}

/** Rear underrun bar and lamp at the end of a chassis. */
function Tail({ x, top }: { x: number; top: number }) {
  return (
    <g>
      <rect x={x - 1.6} y={top} width={1} height={-top - 5} className="fill-art-frame" />
      <rect x={x - 2.2} y={-6.2} width={2.2} height={1.4} rx={0.3} className="fill-art-metal" />
      <rect x={x - 0.9} y={top + 0.4} width={0.9} height={2} rx={0.3} className="fill-critical" />
    </g>
  );
}

/** A forward-control sleeper cab, shared by the truck-tractor and the rigid: front at x = 0. */
function Cab({ body }: { body: string }) {
  const shell =
    'M1.6 -9 L1 -18.5 Q1 -20.5 1.5 -22 L4.4 -31 Q5.6 -34.6 9.4 -35.6 L19.4 -38.2 Q23 -38.8 23 -36.4 V-9 Z';
  return (
    <g>
      {/* Side deflector behind the cab. */}
      <path d="M22.5 -37.4 L25.6 -36.4 V-12 H22.5 Z" className={body} />
      <path d="M22.5 -37.4 L25.6 -36.4 V-12 H22.5 Z" className="fill-black/25" />
      <path d={shell} className={body} />
      {/* Light on the roof, shade along the sill. */}
      <path
        d="M4.4 -31 Q5.6 -34.6 9.4 -35.6 L19.4 -38.2 Q23 -38.8 23 -36.4 V-34.6 L10.4 -32.6 Q7 -32 5.4 -31 Z"
        className={LIGHT}
      />
      <path d="M1.05 -17 H23 V-9 H1.6 L1.1 -16 Z" className={SHADE} />
      {/* Windscreen edge, door window with its reflection, sleeper window. */}
      <path d="M1.9 -21.6 L4.7 -30.4 H6 V-21.6 Z" className="fill-art-glass" />
      <path d="M7.4 -30.2 H13.6 Q14.4 -30.2 14.4 -29.4 V-21.6 H7.4 Z" className="fill-art-glass" />
      <path d="M8.6 -30.2 H11 L8.6 -23.6 H7.4 V-26.8 Z" className="fill-white/20" />
      <rect x={17.4} y={-29.6} width={3.4} height={5} rx={0.9} className="fill-art-glass" />
      {/* Door and sleeper seams, handle. */}
      <path d="M6.7 -30.8 V-12 M15.3 -31 V-9.4 M6.7 -14.2 H15.3" className={SEAM} {...NS} />
      <rect x={12} y={-19.8} width={2.4} height={0.8} rx={0.4} className="fill-art-tyre" />
      {/* Mirror on its arm. */}
      <rect x={3.4} y={-31} width={3} height={0.7} rx={0.3} className="fill-art-tyre" />
      <rect x={3} y={-30.6} width={1.7} height={6.6} rx={0.7} className="fill-art-tyre" />
      {/* Bumper, headlamp and step. */}
      <path d="M0.4 -11.6 H6.4 V-4.4 H2.4 Q0.4 -4.4 0.4 -6.4 Z" className={body} />
      <path d="M0.4 -7.4 H6.4 V-4.4 H2.4 Q0.4 -4.4 0.4 -6.4 Z" className="fill-art-frame" />
      <path d="M0.4 -11 H3.4 L2.8 -8.6 H0.4 Z" className="fill-art-rim" />
      {/* The dark of the wheel arch. */}
      <path d="M6.2 -4.6 V-5.6 A6.8 6.8 0 0 1 19.8 -5.6 V-4.6 Z" className="fill-art-tyre" />
      <rect x={19.8} y={-9.4} width={3.4} height={3.6} rx={0.4} className="fill-art-frame" />
    </g>
  );
}

function FuelTank({ x, w }: { x: number; w: number }) {
  return (
    <g>
      <rect x={x} y={-11.4} width={w} height={7.4} rx={1.6} className="fill-art-metal" />
      <rect x={x + 0.6} y={-10.4} width={w - 1.2} height={1.5} rx={0.7} className="fill-white/40" />
      <rect x={x + 2.4} y={-11.6} width={0.9} height={7.8} className="fill-art-frame" />
      <rect x={x + w - 3.3} y={-11.6} width={0.9} height={7.8} className="fill-art-frame" />
    </g>
  );
}

// ---------------------------------------------------------------- Vehicles

function truckTractor(body: string): Elevation {
  return {
    length: 66,
    height: 38.6,
    node: (
      <g>
        <rect x={5} y={-12} width={60} height={3} className="fill-art-frame" />
        {/* Exhaust stack, air lines and the fifth wheel. */}
        <rect x={27} y={-34} width={1.8} height={23} rx={0.9} className="fill-art-metal" />
        <rect x={26.6} y={-28} width={2.6} height={11} rx={1} className="fill-art-rim" />
        <path
          d="M30.6 -20 C35 -13 36 -16 38 -15 S41 -13 43 -13.4"
          className="stroke-art-tyre fill-none"
          strokeWidth={0.6}
        />
        <path d="M47 -12 L48.6 -14 H57.4 L59 -12 Z" className="fill-art-metal" />
        <path d="M44.6 -14.2 L46 -15.4 H60 L62.4 -13.6 L60 -14 Z" className="fill-art-tyre" />
        <FuelTank x={25} w={13} />
        <Tail x={66} top={-12} />
        <Cab body={body} />
        <Mudguard x={46} />
        <Mudguard x={59.6} />
        {[13, 46, 59.6].map((x) => (
          <Wheel key={x} x={x} />
        ))}
      </g>
    ),
  };
}

function rigid(body: string): Elevation {
  return {
    length: 92,
    height: 38.6,
    node: (
      <g>
        <rect x={5} y={-12} width={86} height={3} className="fill-art-frame" />
        <FuelTank x={27} w={13} />
        <SideGuard x0={42} x1={56} />
        {/* The body isn't recorded, so a plain deck with a headboard. */}
        <rect x={27} y={-15.6} width={65} height={3.6} rx={0.4} className={body} />
        <rect x={27} y={-13.4} width={65} height={1.4} className={SHADE} />
        <rect x={27} y={-31} width={1.8} height={15.6} rx={0.4} className="fill-art-metal" />
        <Tail x={92} top={-12} />
        <Cab body={body} />
        <Mudguard x={64} />
        <Mudguard x={77.6} />
        {[13, 64, 77.6].map((x) => (
          <Wheel key={x} x={x} />
        ))}
      </g>
    ),
  };
}

// ---------------------------------------------------------------- Trailers

/** The chassis beam under a deck, shallower over the truck-tractor's fifth wheel. */
function Beam({ x0, x1, top }: { x0: number; x1: number; top: number }) {
  return (
    <path
      d={`M${x0 + 1} ${top} H${x1 - 1} V${top + 3} H${x0 + 26} L${x0 + 21} ${top + 1.6} H${x0 + 1} Z`}
      className="fill-art-frame"
    />
  );
}

/** A deck edge from `x0` to `x1`, its top at `deck`. */
function Deck({ x0, x1, deck, body }: { x0: number; x1: number; deck: number; body: string }) {
  return (
    <g>
      <rect x={x0} y={deck} width={x1 - x0} height={2.8} rx={0.3} className={body} />
      <rect x={x0} y={deck + 1.7} width={x1 - x0} height={1.1} className={SHADE} />
    </g>
  );
}

/** Low drop sides with posts, standing on a deck. */
function DropSides({
  x0,
  x1,
  deck,
  h,
  body,
}: {
  x0: number;
  x1: number;
  deck: number;
  h: number;
  body: string;
}) {
  const panels = Math.max(2, Math.round((x1 - x0) / 24));
  const w = (x1 - x0) / panels;
  return (
    <g>
      <rect x={x0} y={deck - h} width={x1 - x0} height={h} className={body} />
      <rect x={x0} y={deck - h} width={x1 - x0} height={1.2} className={LIGHT} />
      <rect x={x0} y={deck - h * 0.45} width={x1 - x0} height={h * 0.45} className="fill-black/10" />
      {Array.from({ length: panels + 1 }, (_, i) => (
        <rect
          key={i}
          x={Math.min(x1 - 1.2, Math.max(x0, x0 + i * w - 0.6))}
          y={deck - h - 0.6}
          width={1.2}
          height={h + 0.6}
          className="fill-art-frame"
        />
      ))}
    </g>
  );
}

function Headboard({ x, deck, h }: { x: number; deck: number; h: number }) {
  return <rect x={x} y={deck - h} width={1.8} height={h} rx={0.4} className="fill-art-metal" />;
}

function Twistlock({ x, y }: { x: number; y: number }) {
  return (
    <g className="fill-art-tyre">
      <rect x={x} y={y - 0.8} width={2.6} height={0.8} rx={0.2} />
      <rect x={x + 0.8} y={y - 1.8} width={1} height={1.2} rx={0.4} />
    </g>
  );
}

function semi(type: TrailerType, axles: number | null, body: string): Elevation {
  const n = axles ?? USUAL_AXLES[type];
  /** Running gear under a deck of length `L`: legs, side rails, wheels, tail. */
  const gear = (L: number, top: number, legs = 22, fromRear = 16) => {
    const xs = axleGroup(n, L, fromRear, legs + 18);
    return (
      <g>
        <LandingLegs x={legs} top={top} />
        <SideGuard x0={legs + 6} x1={xs[0]! - 7.4} />
        <Tail x={L} top={top} />
        {xs.map((x) => (
          <g key={x}>
            <Mudguard x={x} />
            <Wheel x={x} />
          </g>
        ))}
      </g>
    );
  };
  switch (type) {
    case 'tautliner': {
      const L = 136;
      const straps = Array.from({ length: 14 }, (_, i) => ((i + 1) * L) / 15);
      return {
        length: L,
        height: 42,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-14} />
            <rect x={0} y={-42} width={L} height={26} rx={0.8} className={body} />
            {/* The curtain: light along the top, shade at the hem, one strap per fold. */}
            <rect x={0} y={-42} width={L} height={2.4} rx={0.8} className="fill-black/25" />
            <rect x={0} y={-39.6} width={L} height={6} className="fill-white/15" />
            <rect x={0} y={-21} width={L} height={5} className="fill-black/10" />
            {straps.map((x) => (
              <g key={x}>
                <rect x={x - 0.35} y={-39.6} width={0.7} height={23} className="fill-black/20" />
                <rect x={x + 0.35} y={-39.6} width={0.5} height={23} className="fill-white/20" />
                <rect x={x - 0.7} y={-18.4} width={1.4} height={2.2} rx={0.3} className="fill-art-frame" />
              </g>
            ))}
            <rect x={0} y={-42} width={1.6} height={26} className="fill-black/25" />
            <rect x={L - 1.6} y={-42} width={1.6} height={26} className="fill-black/25" />
            <rect x={0} y={-16.2} width={L} height={2.4} className="fill-art-metal" />
            {gear(L, -11.4)}
          </g>
        ),
      };
    }
    case 'reefer': {
      const L = 140;
      const seams = Array.from({ length: 10 }, (_, i) => 5 + ((i + 1) * (L - 5)) / 11);
      return {
        length: L,
        height: 42,
        node: (
          <g>
            <Beam x0={5} x1={L} top={-14} />
            <rect x={5} y={-42} width={L - 5} height={26} rx={0.8} className={body} />
            <rect x={5} y={-41} width={L - 5} height={5.4} className={LIGHT} />
            <rect x={5} y={-20.6} width={L - 5} height={4.6} className="fill-black/10" />
            {seams.map((x) => (
              <path key={x} d={`M${x} -41 V-16.4`} className="fill-none stroke-black/15" {...NS} />
            ))}
            <rect x={5} y={-42} width={L - 5} height={1.1} className="fill-art-metal" />
            <rect x={L - 1.4} y={-42} width={1.4} height={26} className="fill-art-metal" />
            {/* The refrigeration unit on the front wall. */}
            <path d="M5 -39.4 H2 Q0 -39.4 0 -37 V-26 Q0 -23.6 2 -23.6 H5 Z" className="fill-art-rim" />
            <path d="M5 -28.6 H0 V-26 Q0 -23.6 2 -23.6 H5 Z" className="fill-art-frame" />
            <path d="M1 -36.6 H4.2 M1 -35 H4.2 M1 -33.4 H4.2 M1 -31.8 H4.2" className={SEAM} {...NS} />
            <rect x={5} y={-16.2} width={L - 5} height={2.4} className="fill-art-metal" />
            {gear(L, -11.4, 26)}
          </g>
        ),
      };
    }
    case 'flat_deck': {
      const L = 136;
      return {
        length: L,
        height: 33,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-13.4} />
            <Deck x0={0} x1={L} deck={-16} body={body} />
            <Headboard x={0} deck={-16} h={17} />
            {gear(L, -10.6)}
          </g>
        ),
      };
    }
    case 'tri_axle': {
      const L = 125;
      return {
        length: L,
        height: 31,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-14} />
            <DropSides x0={0} x1={L} deck={-14} h={9} body={body} />
            <Headboard x={0} deck={-14} h={17} />
            {gear(L, -11)}
          </g>
        ),
      };
    }
    case 'skeletal_20': {
      const L = 75;
      return {
        length: L,
        height: 17,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-12.6} />
            <Deck x0={0} x1={L} deck={-15.2} body={body} />
            <Twistlock x={0.6} y={-15.2} />
            <Twistlock x={L - 3.2} y={-15.2} />
            {gear(L, -9.8, 14, 12)}
          </g>
        ),
      };
    }
    case 'skeletal_40': {
      const L = 125;
      // The gooseneck: the front section sits higher, over the truck-tractor's fifth wheel.
      const neck = `M0.4 -17.2 H29 L34 -14.6 H${L} V-10.8 H33 L27.6 -14 H0.4 Z`;
      return {
        length: L,
        height: 19,
        node: (
          <g>
            <path d={neck} className={body} />
            <path d={`M0.4 -14.9 H28.2 L33.4 -12 H${L} V-10.8 H33 L27.6 -14 H0.4 Z`} className={SHADE} />
            {[48, 62, 76].map((x) => (
              <rect key={x} x={x} y={-13.4} width={5} height={1.4} rx={0.7} className="fill-black/25" />
            ))}
            <Twistlock x={0.8} y={-17.2} />
            <Twistlock x={L - 3.2} y={-14.6} />
            {gear(L, -10.8, 36)}
          </g>
        ),
      };
    }
    case 'skeletal_combo': {
      const L = 125;
      const mid = L / 2;
      return {
        length: L,
        height: 17,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-12.6} />
            <Deck x0={0} x1={L} deck={-15.2} body={body} />
            {/* Twistlocks for one 40 ft or two 20 ft: both ends and the middle pair. */}
            {[0.6, mid - 3.2, mid + 0.6, L - 3.2].map((x) => (
              <Twistlock key={x} x={x} y={-15.2} />
            ))}
            {gear(L, -9.8)}
          </g>
        ),
      };
    }
    case 'interlink':
    case 'superlink':
      return link(type, n, body);
    case 'other':
    default: {
      const L = 110;
      return {
        length: L,
        height: 16,
        node: (
          <g>
            <Beam x0={0} x1={L} top={-13.4} />
            <Deck x0={0} x1={L} deck={-16} body={body} />
            {gear(L, -10.6)}
          </g>
        ),
      };
    }
  }
}

/**
 * Interlink and superlink: a front trailer carrying a fifth wheel, and a rear trailer coupled to it.
 * One record covers both, so both are drawn as the record. The interlink pair is two equal-ish
 * units with drop sides; the superlink a short front and a long rear unit, both flat decks.
 * A recorded axle count is split between the units (front gets the smaller half).
 */
function link(type: 'interlink' | 'superlink', n: number, body: string): Elevation {
  const front = Math.max(1, Math.floor(n / 2));
  const rear = Math.max(1, n - front);
  const sides = type === 'interlink';
  const F = sides ? 78 : 64; // front unit deck length
  const R0 = F + 2; // rear unit nose, over the front unit's fifth wheel
  const L = sides ? 172 : 184;
  const wheels = (xs: number[]) =>
    xs.map((x) => (
      <g key={x}>
        <Mudguard x={x} />
        <Wheel x={x} />
      </g>
    ));
  const frontAxles = axleGroup(front, F + 10, 10, 34);
  const rearAxles = axleGroup(rear, L, 16, R0 + 30);
  return {
    length: L,
    height: 31,
    node: (
      <g>
        {/* Front unit, with its fifth wheel behind the deck. */}
        <Beam x0={0} x1={F + 14} top={-14} />
        {sides ? (
          <DropSides x0={0} x1={F} deck={-14} h={9} body={body} />
        ) : (
          <Deck x0={0} x1={F} deck={-16.6} body={body} />
        )}
        <Headboard x={0} deck={-14} h={17} />
        <path d={`M${F + 2} -14 L${F + 3} -15.6 H${F + 11} L${F + 12} -14 Z`} className="fill-art-metal" />
        <LandingLegs x={20} top={-11} />
        <SideGuard x0={26} x1={frontAxles[0]! - 7.4} />
        {wheels(frontAxles)}
        {/* Rear unit. */}
        <Beam x0={R0} x1={L} top={-17} />
        {sides ? (
          <DropSides x0={R0} x1={L} deck={-17} h={9} body={body} />
        ) : (
          <Deck x0={R0} x1={L} deck={-19.6} body={body} />
        )}
        {sides ? null : <Headboard x={R0} deck={-17} h={14} />}
        <SideGuard x0={R0 + 24} x1={rearAxles[0]! - 7.4} />
        <Tail x={L} top={-14} />
        {wheels(rearAxles)}
      </g>
    ),
  };
}

/** The side elevation of one unit, painted in `tone`. */
export function elevation(unit: DrawnUnit, tone: Tone): Elevation {
  const body = BODY[tone];
  if (unit.kind === 'vehicle') return unit.type === 'truck_tractor' ? truckTractor(body) : rigid(body);
  return semi(unit.type, unit.axles, body);
}
