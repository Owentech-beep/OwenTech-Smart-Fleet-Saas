// Numbers and money in the South African business style, independent of the ICU version.
import { describe, expect, it } from 'vitest';
import { formatInteger, formatQuantity, formatZar } from '@/domain/format';
import { formatDate, formatDateTime, trialText } from '@/app/_components/format';

describe('formatInteger', () => {
  it('groups thousands with commas', () => {
    expect(formatInteger(0)).toBe('0');
    expect(formatInteger(999)).toBe('999');
    expect(formatInteger(1000)).toBe('1,000');
    expect(formatInteger(412345)).toBe('412,345');
    expect(formatInteger(1234567)).toBe('1,234,567');
    expect(formatInteger(-34000)).toBe('-34,000');
  });
});

describe('formatQuantity', () => {
  it('shows the unit, and a dash (never 0) for missing values', () => {
    expect(formatQuantity(34000, 'kg')).toBe('34,000 kg');
    expect(formatQuantity(0, 'km')).toBe('0 km');
    expect(formatQuantity(null, 'kg')).toBe('—');
    expect(formatQuantity(undefined, 'km')).toBe('—');
  });
});

describe('formatZar', () => {
  it('formats integer cents as rand', () => {
    expect(formatZar(123456)).toBe('R1,234.56');
    expect(formatZar(5)).toBe('R0.05');
    expect(formatZar(100000000)).toBe('R1,000,000.00');
    expect(formatZar(-5000)).toBe('-R50.00');
  });
  it('refuses fractional cents', () => {
    expect(() => formatZar(10.5)).toThrow();
  });
});

describe('dates in the organisation time zone (blueprint §5)', () => {
  const tz = 'Africa/Johannesburg';
  it('uses the short month, in SAST, whatever the ICU', () => {
    // 22:30 UTC on 19 Dec is 00:30 on 20 Dec in Johannesburg.
    expect(formatDate(new Date('2026-12-19T22:30:00Z'), tz)).toBe('20 Dec 2026');
    expect(formatDateTime(new Date('2026-12-20T12:05:00Z'), tz)).toBe('20 Dec 2026, 14:05');
    expect(formatDateTime(new Date('2027-09-03T22:00:00Z'), tz)).toBe('4 Sep 2027, 00:00');
  });
});

describe('trialText', () => {
  const tz = 'Africa/Johannesburg';
  const now = new Date('2026-12-20T08:00:00Z'); // 10:00 SAST
  it('counts calendar days left in the organisation time zone', () => {
    expect(trialText(new Date('2026-12-29T08:00:00Z'), tz, now)).toBe('Free trial, 9 days left');
    expect(trialText(new Date('2027-01-03T08:00:00Z'), tz, now)).toBe('Free trial, 14 days left');
    expect(trialText(new Date('2026-12-21T06:00:00Z'), tz, now)).toBe('Free trial, 1 day left');
  });
  it('says "last day" on the final day, never "today left"', () => {
    expect(trialText(new Date('2026-12-20T20:00:00Z'), tz, now)).toBe('Free trial, last day');
  });
  it('says when it ended once it is over', () => {
    expect(trialText(new Date('2026-12-20T08:00:00Z'), tz, now)).toBe('Free trial ended 20 Dec 2026');
    expect(trialText(new Date('2026-12-03T08:00:00Z'), tz, now)).toBe('Free trial ended 3 Dec 2026');
  });
});
