// The hero slot's data contract (blueprint §9.12). The 2D drawings take exactly this, and the later
// 3D view must take the same and nothing else: the recorded type, the recorded axle count (or null)
// and which unit the page is about. No position, motion, reading, colour, livery or registration
// plate is part of it; the identifier stays in HTML above the stage. Pure: safe on server and client.
import {
  TRAILER_TYPE_LABELS,
  VEHICLE_KIND_LABELS,
  type TrailerType,
  type VehicleKind,
} from '@/domain/master-data';

export type DrawnUnit =
  | { kind: 'vehicle'; type: VehicleKind; axles: number | null; current: boolean }
  | { kind: 'trailer'; type: TrailerType; axles: number | null; current: boolean };

/** Builds a unit from a record's stored type, falling back to the generic drawing for unknown values. */
export function drawnUnit(
  kind: 'vehicle' | 'trailer',
  type: string,
  axles: number | null,
  current = true,
): DrawnUnit {
  if (kind === 'vehicle')
    return {
      kind,
      type: (type in VEHICLE_KIND_LABELS ? type : 'rigid') as VehicleKind,
      axles: null,
      current,
    };
  return {
    kind,
    type: (type in TRAILER_TYPE_LABELS ? type : 'other') as TrailerType,
    axles: axles !== null && axles >= 1 && axles <= 6 ? axles : null,
    current,
  };
}

/** The type's usual axle count: drawn when the record doesn't say (the facts line then says so). */
export const USUAL_AXLES: Record<VehicleKind | TrailerType, number> = {
  truck_tractor: 3,
  rigid: 3,
  tri_axle: 3,
  skeletal_20: 2,
  skeletal_40: 3,
  skeletal_combo: 3,
  interlink: 5,
  superlink: 5,
  tautliner: 3,
  reefer: 3,
  flat_deck: 3,
  other: 2,
};

/** "truck-tractor", "tautliner": the type in running text, for the drawing's text alternative. */
export function unitNoun(u: DrawnUnit): string {
  const label =
    u.kind === 'vehicle'
      ? u.type === 'truck_tractor'
        ? 'Truck-tractor'
        : VEHICLE_KIND_LABELS[u.type]
      : u.type === 'other'
        ? 'Trailer'
        : `${TRAILER_TYPE_LABELS[u.type].replace(/ \(.*\)$/, '')} trailer`;
  return label.charAt(0).toLowerCase() + label.slice(1);
}
