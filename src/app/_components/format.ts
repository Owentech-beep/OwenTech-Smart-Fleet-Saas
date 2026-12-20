// Dates and times shown in the organisation's time zone (stored in UTC). South African style.
import { daysBetween, formatDay, todayIn } from '@/domain/dates';

/** The time of day in a time zone, 24-hour: "14:05". */
function timeIn(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('hour').padStart(2, '0')}:${get('minute').padStart(2, '0')}`;
}

/** "20 Dec 2026, 14:05" in the organisation's time zone (blueprint §5). */
export function formatDateTime(d: Date, timeZone: string): string {
  return `${formatDate(d, timeZone)}, ${timeIn(d, timeZone)}`;
}

/** "20 Dec 2026" in the organisation's time zone (blueprint §5). Short month, built by hand. */
export function formatDate(d: Date, timeZone: string): string {
  return formatDay(todayIn(timeZone, d));
}

/**
 * The trial line in the company control (blueprint §8.5): "Free trial, 9 days left",
 * "Free trial, 1 day left", "Free trial, last day", then "Free trial ended 3 Jan 2027".
 * Counted in calendar days in the organisation's time zone. Matte until billing exists (M10).
 */
export function trialText(until: Date, timeZone: string, now = new Date()): string {
  if (until.getTime() <= now.getTime()) return `Free trial ended ${formatDate(until, timeZone)}`;
  const days = daysBetween(todayIn(timeZone, now), todayIn(timeZone, until));
  if (days <= 0) return 'Free trial, last day';
  return days === 1 ? 'Free trial, 1 day left' : `Free trial, ${days} days left`;
}

/**
 * "3 days", "1 day", "today". Deprecated: use trialText, which never says "today left" and
 * reads "ended" once the trial is over. Kept until the old trial band is gone.
 */
export function daysLeft(until: Date, now = new Date()): string {
  const days = Math.ceil((until.getTime() - now.getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  return days === 1 ? '1 day' : `${days} days`;
}

/** A browser label from a user agent, for the sessions list. Approximate by nature. */
export function deviceLabel(ua: string | null): string {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown system';
  return `${browser} on ${os}`;
}
