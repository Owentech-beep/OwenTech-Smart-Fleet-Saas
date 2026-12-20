// Calendar dates (expiry, issue) as `YYYY-MM-DD` strings in the organisation's time zone. Stored
// as SQL `date`, so no time-zone shift can move an expiry date by a day.

/** Today's date in a time zone, as `YYYY-MM-DD`. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function toUtcDay(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!) / 86_400_000;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return toUtcDay(to) - toUtcDay(from);
}

export function addDays(date: string, days: number): string {
  return new Date((toUtcDay(date) + days) * 86_400_000).toISOString().slice(0, 10);
}

/** True for a real calendar date in `YYYY-MM-DD` form. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

/**
 * Parse a date as South Africans type it: `2027-01-31`, `31/01/2027`, `31-01-2027` or `31.01.2027`.
 * Day first, never month first. Null when it isn't a real date.
 */
export function parseSaDate(raw: string): string | null {
  const v = raw.trim();
  if (isIsoDate(v)) return v;
  const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(v);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A calendar date (`YYYY-MM-DD`) as South Africans read it: "12 Mar 2027" (blueprint §5). Built by
 * hand, not from the locale, so Node and browsers agree whatever their ICU version.
 */
export function formatDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

export type ExpiryState = 'no_expiry' | 'expired' | 'due' | 'valid';

export interface ExpiryStatus {
  state: ExpiryState;
  /** Days until expiry (0 on the day, negative once expired). Null with no expiry date. */
  daysLeft: number | null;
}

/** A document is valid up to and including its expiry date. "Due" means within the warning window. */
export function expiryStatus(expiresOn: string | null, today: string, warningDays: number): ExpiryStatus {
  if (!expiresOn) return { state: 'no_expiry', daysLeft: null };
  const daysLeft = daysBetween(today, expiresOn);
  if (daysLeft < 0) return { state: 'expired', daysLeft };
  if (daysLeft <= warningDays) return { state: 'due', daysLeft };
  return { state: 'valid', daysLeft };
}

export function expiryLabel(s: ExpiryStatus): string {
  switch (s.state) {
    case 'no_expiry':
      return 'No expiry date';
    case 'expired':
      return s.daysLeft === -1 ? 'Expired yesterday' : `Expired ${-s.daysLeft!} days ago`;
    case 'due':
      return s.daysLeft === 0
        ? 'Expires today'
        : s.daysLeft === 1
          ? 'Expires tomorrow'
          : `Expires in ${s.daysLeft} days`;
    case 'valid':
      return 'Valid';
  }
}

/** For detail pages: "Valid until 12 Mar 2027" (blueprint §8.2). Lists keep the short "Valid". */
export function validUntilLabel(expiresOn: string): string {
  return `Valid until ${formatDay(expiresOn)}`;
}

/** Offset of a time zone from UTC at an instant, in minutes (Johannesburg: +120). */
function offsetMinutes(at: Date, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    +parts.year!,
    +parts.month! - 1,
    +parts.day!,
    +parts.hour!,
    +parts.minute!,
    +parts.second!,
  );
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** A wall-clock time typed in a time zone (`YYYY-MM-DDTHH:mm`, as datetime-local sends) as a UTC instant. */
export function zonedLocalToUtc(local: string, timeZone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!m || !isIsoDate(`${m[1]}-${m[2]}-${m[3]}`) || +m[4]! > 23 || +m[5]! > 59) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  let at = guess - offsetMinutes(new Date(guess), timeZone) * 60_000;
  // Second pass settles times near a daylight-saving change.
  at = guess - offsetMinutes(new Date(at), timeZone) * 60_000;
  return new Date(at);
}

/** A UTC instant as `YYYY-MM-DDTHH:mm` in a time zone, for a datetime-local field. */
export function utcToZonedLocal(at: Date, timeZone: string): string {
  const local = new Date(at.getTime() + offsetMinutes(at, timeZone) * 60_000);
  return local.toISOString().slice(0, 16);
}
