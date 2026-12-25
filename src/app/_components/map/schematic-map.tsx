// The schematic map (blueprint §9.15): recorded pins on a plain stage, no map tiles (rule 9: no
// tile provider is approved). Pins sit only where a person typed a position in; nothing is
// geocoded, estimated or animated, and no vehicle appears until positions are recorded (M4, M6).
// The stage is decoration (aria-hidden): the same pins are a list of links under it. Server-safe.
import Link from 'next/link';
import type { LocationKind } from '@/domain/master-data';
import { LOCATION_KIND_LABELS } from '@/domain/master-data';
import { Icon, type IconName } from '../icons';
import { SampleMark } from '../records';
import { focusRing } from '../styles';
import { LESOTHO, SA_OUTLINE } from './sa-outline';

export interface MapPin {
  id: string;
  name: string;
  kind: LocationKind;
  /** The town, if recorded: the label on the stage (the list under it gives the full name). */
  city: string | null;
  latitude: number;
  longitude: number;
  href?: string;
  isSample: boolean;
}

/** A shape and an icon per kind, so the kind survives greyscale and colour-vision deficiency. */
export const PIN_STYLE: Record<LocationKind, { shape: 'square' | 'circle' | 'diamond'; icon: IconName }> = {
  depot: { shape: 'square', icon: 'warehouse' },
  terminal: { shape: 'square', icon: 'container' },
  empty_depot: { shape: 'square', icon: 'containers' },
  customer_site: { shape: 'circle', icon: 'company' },
  border_post: { shape: 'diamond', icon: 'barrier' },
  weighbridge: { shape: 'diamond', icon: 'weighbridge' },
};

const W = 400;
const H = 300;
/** South Africa's bounds, so the country stays in view however the pins cluster. */
const SA_BOUNDS = { west: 16.3, east: 32.9, south: -34.9, north: -22.1 };
const KM_PER_DEGREE = 111.32;
/** Labels sit beside pins up to this many (§9.15). */
const LABEL_LIMIT = 8;
/** Pins closer than this (stage units) would cover each other, so they share one numbered pin. */
const CLUSTER = 34;

/**
 * Equirectangular with a cos(latitude) correction, fitted to the pins and South Africa plus 10 %
 * padding, centred in a 4:3 stage. Returns positions in stage units (0..400, 0..300).
 */
function projection(pins: MapPin[]) {
  const lons = [SA_BOUNDS.west, SA_BOUNDS.east, ...pins.map((p) => p.longitude)];
  const lats = [SA_BOUNDS.south, SA_BOUNDS.north, ...pins.map((p) => p.latitude)];
  const west = Math.min(...lons);
  const east = Math.max(...lons);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  const k = Math.cos((((north + south) / 2) * Math.PI) / 180);
  const spanX = (east - west) * k * 1.2;
  const spanY = (north - south) * 1.2;
  const scale = Math.min(W / spanX, H / spanY);
  const cx = ((west + east) / 2) * k;
  const cy = (north + south) / 2;
  const at = (lon: number, lat: number) => ({
    x: W / 2 + (lon * k - cx) * scale,
    y: H / 2 - (lat - cy) * scale,
  });
  /** Stage units per kilometre, for the scale bar. */
  const perKm = scale / KM_PER_DEGREE;
  return { at, perKm };
}

function ring(
  points: readonly (readonly [number, number])[],
  at: (lon: number, lat: number) => { x: number; y: number },
) {
  return (
    points
      .map(([lon, lat], i) => {
        const { x, y } = at(lon, lat);
        return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join('') + 'Z'
  );
}

const SHAPE: Record<'square' | 'circle' | 'diamond', string> = {
  square: 'rounded-xs',
  circle: 'rounded-full',
  diamond: 'rounded-xs rotate-45 scale-[0.85]',
};

/** A 24 px pin: ink fill, white icon (§9.15). */
export function PinMark({ kind }: { kind: LocationKind }) {
  const { shape, icon } = PIN_STYLE[kind];
  return (
    <span className="relative flex size-6 shrink-0 items-center justify-center">
      <span aria-hidden="true" className={`bg-ink absolute inset-0 ${SHAPE[shape]}`} />
      <Icon name={icon} className="text-surface relative size-3.5" />
    </span>
  );
}

/**
 * The stage (4:3, `band`, `radius-tile`) with South Africa's outline and the recorded pins, labelled
 * beside the pin when there are 8 or fewer, and a scale bar.
 */
export function SchematicMap({ pins }: { pins: MapPin[] }) {
  const { at, perKm } = projection(pins);
  const outline = `${ring(SA_OUTLINE, at)}${ring(LESOTHO, at)}`;
  const clusters: { x: number; y: number; pins: MapPin[] }[] = [];
  for (const p of pins) {
    const { x, y } = at(p.longitude, p.latitude);
    const near = clusters.find((c) => Math.hypot(c.x - x, c.y - y) < CLUSTER);
    if (near) near.pins.push(p);
    else clusters.push({ x, y, pins: [p] });
  }
  const labelled = clusters.length <= LABEL_LIMIT;
  // A round scale-bar length near a fifth of the stage.
  const km = [50, 100, 200, 300, 500].find((d) => d * perKm >= W / 6) ?? 500;
  return (
    <div aria-hidden="true" className="bg-band rounded-tile relative aspect-[4/3] w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="absolute inset-0 size-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d={outline}
          fillRule="evenodd"
          className="fill-surface stroke-line-strong [stroke-width:1]"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {clusters.map(({ x, y, pins: here }) => {
        const p = here[0]!;
        const right = x / W < 0.5;
        const towns = new Set(here.map((h) => h.city));
        const name = here.length === 1 ? (p.city ?? p.name) : towns.size === 1 && p.city ? p.city : null;
        const sample = here.every((h) => h.isSample);
        return (
          <span
            key={p.id}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
          >
            {here.length === 1 ? (
              <PinMark kind={p.kind} />
            ) : (
              <span className="bg-ink text-surface text-small flex size-6 items-center justify-center rounded-full font-semibold tabular-nums">
                {here.length}
              </span>
            )}
            {labelled ? (
              <span
                className={`text-small text-ink bg-surface/90 absolute top-1/2 max-w-32 -translate-y-1/2 truncate rounded-xs px-1 ${right ? 'left-7' : 'right-7'}`}
              >
                {name ?? `${here.length} locations`}
                {sample ? ' (sample)' : ''}
              </span>
            ) : null}
          </span>
        );
      })}
      {/* The scale bar, sized against the stage itself. */}
      <span className="text-small text-muted absolute right-[3%] bottom-5">{km} km</span>
      <span
        className="border-muted absolute right-[3%] bottom-3 h-1.5 border-x border-b"
        style={{ width: `${((km * perKm) / W) * 100}%` }}
      />
    </div>
  );
}

/** The pins as a list of links (§9.15): what keyboard and screen-reader users get instead of the stage. */
export function PinList({ pins, className = '' }: { pins: MapPin[]; className?: string }) {
  return (
    <ul className={`flex flex-col gap-1 ${className}`}>
      {pins.map((p) => (
        <li key={p.id} className="flex min-w-0 items-center gap-2">
          <PinMark kind={p.kind} />
          {p.href ? (
            <Link
              href={p.href}
              className={`text-ink min-w-0 truncate rounded-xs underline-offset-4 hover:underline ${focusRing}`}
            >
              {p.name}
            </Link>
          ) : (
            <span className="min-w-0 truncate">{p.name}</span>
          )}
          <span className="text-small text-muted shrink-0">{LOCATION_KIND_LABELS[p.kind]}</span>
          {p.isSample ? <SampleMark /> : null}
        </li>
      ))}
    </ul>
  );
}
