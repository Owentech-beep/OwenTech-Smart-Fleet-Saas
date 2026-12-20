// Odometer rules (M2 acceptance criterion 5). History is append-only: a wrong reading is replaced
// by a correction that points at it, and the corrected reading is then ignored.

import { formatInteger } from './format';
import type { RollbackReason } from './master-data';

export interface OdometerReading {
  id: string;
  readingKm: number;
  readAt: Date;
  receivedAt: Date;
  rollbackReason: RollbackReason | null;
  correctsId: string | null;
}

export interface NewOdometerReading {
  readingKm: number;
  readAt: Date;
  rollbackReason: RollbackReason | null;
  correctsId: string | null;
}

export const MAX_READING_KM = 9_999_999;
/** Clock skew allowed between a phone or browser and the server. */
export const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

const byTime = (a: OdometerReading, b: OdometerReading) =>
  a.readAt.getTime() - b.readAt.getTime() || a.receivedAt.getTime() - b.receivedAt.getTime();

/** Readings that count: everything except those a later correction replaced. Oldest first. */
export function effectiveReadings(all: readonly OdometerReading[]): OdometerReading[] {
  const corrected = new Set(all.map((r) => r.correctsId).filter((id): id is string => id !== null));
  return all.filter((r) => !corrected.has(r.id)).sort(byTime);
}

export function latestReading(all: readonly OdometerReading[]): OdometerReading | null {
  return effectiveReadings(all).at(-1) ?? null;
}

export type OdometerProblem =
  | { code: 'invalid'; message: string }
  | { code: 'future'; message: string }
  | { code: 'needs_reason'; message: string; previous: OdometerReading }
  | { code: 'later_lower'; message: string; next: OdometerReading }
  | { code: 'unknown_correction'; message: string };

/**
 * Check a new reading against the history. Lower than the reading before it needs a reason (meter
 * replaced or reset), unless it corrects that reading. Higher than a later reading means the date
 * or the number is wrong, unless that later reading itself records a reset.
 */
export function checkOdometerReading(
  history: readonly OdometerReading[],
  candidate: NewOdometerReading,
  now: Date,
  formatWhen: (d: Date) => string = (d) => d.toISOString(),
): OdometerProblem | null {
  if (
    !Number.isInteger(candidate.readingKm) ||
    candidate.readingKm < 0 ||
    candidate.readingKm > MAX_READING_KM
  )
    return { code: 'invalid', message: 'Enter the odometer reading in whole kilometres.' };
  if (candidate.readAt.getTime() > now.getTime() + FUTURE_TOLERANCE_MS)
    return { code: 'future', message: 'The reading time is in the future.' };

  let others = effectiveReadings(history);
  if (candidate.correctsId !== null) {
    if (!others.some((r) => r.id === candidate.correctsId))
      return {
        code: 'unknown_correction',
        message: 'That reading has already been corrected, or doesn’t belong to this vehicle.',
      };
    others = others.filter((r) => r.id !== candidate.correctsId);
  }

  const t = candidate.readAt.getTime();
  const previous = others.filter((r) => r.readAt.getTime() <= t).at(-1);
  const next = others.find((r) => r.readAt.getTime() > t);

  if (previous && candidate.readingKm < previous.readingKm && candidate.rollbackReason === null)
    return {
      code: 'needs_reason',
      previous,
      message: `This is lower than the reading of ${formatInteger(previous.readingKm)} km on ${formatWhen(previous.readAt)}. Say why (odometer replaced or reset), or correct that reading instead.`,
    };
  if (next && next.readingKm < candidate.readingKm && next.rollbackReason === null)
    return {
      code: 'later_lower',
      next,
      message: `A later reading (${formatInteger(next.readingKm)} km on ${formatWhen(next.readAt)}) is lower than this. Check the date and the reading.`,
    };
  return null;
}
