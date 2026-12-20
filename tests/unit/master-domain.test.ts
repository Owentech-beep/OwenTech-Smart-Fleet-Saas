// Pure M2 domain rules: ISO 6346, identifiers, phone numbers, dates and expiry, odometer, CSV.
import { describe, expect, it } from 'vitest';
import {
  checkContainerNumber,
  containerSearchKey,
  formatContainerNumber,
  iso6346CheckDigit,
  parseContainerNumber,
} from '@/domain/iso6346';
import {
  checkDriverCode,
  checkRegistration,
  formatPhone,
  normalisePhone,
  registrationKey,
  vinWarning,
} from '@/domain/identifiers';
import {
  addDays,
  daysBetween,
  expiryLabel,
  expiryStatus,
  formatDay,
  parseSaDate,
  todayIn,
  validUntilLabel,
} from '@/domain/dates';
import {
  checkOdometerReading,
  effectiveReadings,
  latestReading,
  type OdometerReading,
} from '@/domain/odometer';
import { escapeCsvCell, parseCsv, toCsv } from '@/domain/csv';

describe('ISO 6346', () => {
  it('computes published check digits', () => {
    // The worked example in ISO 6346 and most references.
    expect(iso6346CheckDigit('CSQU305438')).toBe('3');
    expect(parseContainerNumber('CSQU3054383')?.checkDigitValid).toBe(true);
    // Other known-good numbers.
    expect(parseContainerNumber('MSKU9070323')?.checkDigitValid).toBe(true);
    expect(parseContainerNumber('TGHU1234560')?.expectedCheckDigit).toBe(iso6346CheckDigit('TGHU123456'));
  });

  it('maps a remainder of 10 to check digit 0', () => {
    // Search serials until one gives remainder 10, then confirm it is shown as 0.
    let found = false;
    for (let n = 0; n < 2000 && !found; n++) {
      const serial = String(n).padStart(6, '0');
      const letters: Record<string, number> = { A: 10, B: 12, C: 13, U: 32 };
      const sum =
        letters.A! * 1 +
        letters.B! * 2 +
        letters.C! * 4 +
        letters.U! * 8 +
        [...serial].reduce((s, d, i) => s + Number(d) * 2 ** (i + 4), 0);
      if (sum % 11 === 10) {
        expect(iso6346CheckDigit(`ABCU${serial}`)).toBe('0');
        found = true;
      }
    }
    expect(found).toBe(true);
  });

  it('reads numbers typed with spaces, hyphens and lower case, and formats them', () => {
    const n = parseContainerNumber(' csqu-305438 3 ')!;
    expect(n).toMatchObject({ owner: 'CSQ', category: 'U', serial: '305438', checkDigit: '3' });
    expect(formatContainerNumber(n)).toBe('CSQU 305438 3');
    expect(formatContainerNumber(parseContainerNumber('CSQU305438')!)).toBe('CSQU 305438');
  });

  it('search tolerates spaces and a missing or wrong check digit', () => {
    const key = 'CSQU305438';
    expect(containerSearchKey('CSQU 305438 3')).toBe(key);
    expect(containerSearchKey('csqu305438')).toBe(key);
    expect(containerSearchKey('CSQU3054389')).toBe(key);
    expect(containerSearchKey('CSQ305438')).toBeNull();
  });

  it('warns (never rejects) for a wrong or missing check digit, and rejects a wrong shape', () => {
    expect(checkContainerNumber('CSQU3054383')).toEqual({
      ok: true,
      formatted: 'CSQU 305438 3',
      warnings: [],
    });
    const wrong = checkContainerNumber('CSQU3054384');
    expect(wrong.ok).toBe(true);
    expect(wrong.warnings[0]).toMatch(/expected 3, entered 4/);
    const missing = checkContainerNumber('CSQU305438');
    expect(missing.ok).toBe(true);
    expect(missing.warnings[0]).toMatch(/should be 3/);
    expect(checkContainerNumber('CSQX3054383').ok).toBe(false); // category must be U, J or Z
    expect(checkContainerNumber('CSQU30543').ok).toBe(false);
    expect(checkContainerNumber('').ok).toBe(false);
  });
});

describe('registrations, VINs and driver codes', () => {
  it('matches registrations ignoring case, spaces and hyphens', () => {
    expect(registrationKey('nd 123-456')).toBe('ND123456');
    expect(checkRegistration('  bc 12   de gp ')).toEqual({ value: 'BC 12 DE GP', key: 'BC12DEGP' });
    expect(checkRegistration('CA 123-456')).toEqual({ value: 'CA 123-456', key: 'CA123456' });
  });

  it('rejects empty, odd characters and over-long registrations', () => {
    expect(checkRegistration('  ')).toHaveProperty('error');
    expect(checkRegistration('ND/123')).toHaveProperty('error');
    expect(checkRegistration('A')).toHaveProperty('error');
    expect(checkRegistration('A'.repeat(21))).toHaveProperty('error');
  });

  it('warns about unusual VINs only', () => {
    expect(vinWarning('')).toBeNull();
    expect(vinWarning('1HGCM82633A004352')).toBeNull();
    expect(vinWarning('1HGCM82633A00435')).toMatch(/17/);
    expect(vinWarning('1HGCM82633A00435O')).toMatch(/I, O or Q/);
  });

  it('upper-cases driver codes and rejects bad ones', () => {
    expect(checkDriverCode(' d-014 ')).toEqual({ value: 'D-014' });
    expect(checkDriverCode('-D1')).toHaveProperty('error');
    expect(checkDriverCode('D 14')).toHaveProperty('error');
    expect(checkDriverCode('')).toHaveProperty('error');
  });
});

describe('phone numbers', () => {
  it('normalises the ways South African numbers are typed', () => {
    for (const raw of [
      '082 123 4567',
      '0821234567',
      '+27 82 123 4567',
      '27821234567',
      '(082) 123-4567',
      '0027821234567',
    ])
      expect(normalisePhone(raw), raw).toEqual({ value: '+27821234567' });
  });

  it('accepts international numbers with + and rejects malformed ones', () => {
    expect(normalisePhone('+263 77 123 4567')).toEqual({ value: '+263771234567' });
    for (const raw of ['', '12345', '082 123 456', '+27 082 123 4567', '+27 82 123 45678', 'phone me'])
      expect(normalisePhone(raw), raw).toHaveProperty('error');
  });

  it('formats SA numbers for display', () => {
    expect(formatPhone('+27821234567')).toBe('082 123 4567');
    expect(formatPhone('+263771234567')).toBe('+263771234567');
  });
});

describe('dates and expiry', () => {
  it('takes today from the organisation’s time zone, not UTC', () => {
    // 22:30 UTC on 31 Dec is already 1 Jan in Johannesburg (UTC+2).
    const late = new Date('2026-12-31T22:30:00Z');
    expect(todayIn('Africa/Johannesburg', late)).toBe('2027-01-01');
    expect(todayIn('UTC', late)).toBe('2026-12-31');
  });

  it('parses day-first dates and rejects impossible ones', () => {
    expect(parseSaDate('2027-01-31')).toBe('2027-01-31');
    expect(parseSaDate('31/01/2027')).toBe('2027-01-31');
    expect(parseSaDate('1/2/2027')).toBe('2027-02-01');
    expect(parseSaDate('31-01-2027')).toBe('2027-01-31');
    expect(parseSaDate('31.01.2027')).toBe('2027-01-31');
    expect(parseSaDate('2027-02-29')).toBeNull();
    expect(parseSaDate('29/02/2028')).toBe('2028-02-29');
    expect(parseSaDate('01/31/2027')).toBeNull(); // month-first is never guessed
    expect(parseSaDate('next week')).toBeNull();
  });

  it('counts days across month and year ends', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2027-03-01', '2027-02-27')).toBe(-2);
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
  });

  it('is valid on the expiry date, expired the day after, and due within the window', () => {
    const today = '2027-01-10';
    expect(expiryStatus(null, today, 30)).toEqual({ state: 'no_expiry', daysLeft: null });
    expect(expiryStatus('2027-01-09', today, 30)).toEqual({ state: 'expired', daysLeft: -1 });
    expect(expiryStatus('2027-01-10', today, 30)).toEqual({ state: 'due', daysLeft: 0 });
    expect(expiryStatus('2027-02-09', today, 30)).toEqual({ state: 'due', daysLeft: 30 });
    expect(expiryStatus('2027-02-10', today, 30)).toEqual({ state: 'valid', daysLeft: 31 });
    expect(expiryLabel(expiryStatus('2027-01-09', today, 30))).toBe('Expired yesterday');
    expect(expiryLabel(expiryStatus('2027-01-10', today, 30))).toBe('Expires today');
    expect(expiryLabel(expiryStatus('2027-01-15', today, 30))).toBe('Expires in 5 days');
  });

  it('writes calendar dates with a short month, and "Valid until" for detail pages', () => {
    expect(formatDay('2027-03-12')).toBe('12 Mar 2027');
    expect(formatDay('2026-12-01')).toBe('1 Dec 2026');
    expect(formatDay('2027-09-30')).toBe('30 Sep 2027'); // never "Sept", whatever the ICU
    expect(validUntilLabel('2027-03-12')).toBe('Valid until 12 Mar 2027');
  });
});

describe('odometer rule', () => {
  const at = (d: string) => new Date(`${d}T08:00:00Z`);
  const r = (id: string, km: number, d: string, extra: Partial<OdometerReading> = {}): OdometerReading => ({
    id,
    readingKm: km,
    readAt: at(d),
    receivedAt: at(d),
    rollbackReason: null,
    correctsId: null,
    ...extra,
  });
  const now = at('2027-01-31');
  const history = [r('a', 100_000, '2027-01-01'), r('b', 101_500, '2027-01-10')];
  const candidate = (km: number, d: string, extra: Partial<OdometerReading> = {}) => ({
    readingKm: km,
    readAt: at(d),
    rollbackReason: null,
    correctsId: null,
    ...extra,
  });

  it('accepts a higher reading', () => {
    expect(checkOdometerReading(history, candidate(102_000, '2027-01-20'), now)).toBeNull();
    expect(checkOdometerReading([], candidate(0, '2027-01-20'), now)).toBeNull();
  });

  it('needs a reason for a lower reading (criterion 5), and accepts one with it', () => {
    expect(checkOdometerReading(history, candidate(50, '2027-01-20'), now)).toMatchObject({
      code: 'needs_reason',
      previous: { id: 'b' },
    });
    expect(
      checkOdometerReading(history, candidate(50, '2027-01-20', { rollbackReason: 'meter_replaced' }), now),
    ).toBeNull();
  });

  it('rejects a back-dated reading higher than a later one, unless the later one was a reset', () => {
    expect(checkOdometerReading(history, candidate(101_000, '2027-01-05'), now)).toBeNull();
    expect(checkOdometerReading(history, candidate(105_000, '2027-01-05'), now)).toMatchObject({
      code: 'later_lower',
      next: { id: 'b' },
    });
    const afterReset = [
      r('a', 300_000, '2027-01-01'),
      r('b', 20, '2027-01-10', { rollbackReason: 'meter_replaced' }),
    ];
    expect(checkOdometerReading(afterReset, candidate(300_500, '2027-01-05'), now)).toBeNull();
  });

  it('corrects a wrong reading without needing a reason, and ignores the corrected one', () => {
    const typo = [...history, r('c', 1_015_000, '2027-01-15')]; // an extra zero
    expect(latestReading(typo)?.id).toBe('c');
    expect(checkOdometerReading(typo, candidate(101_800, '2027-01-20'), now)).toMatchObject({
      code: 'needs_reason',
    });
    const fix = candidate(101_800, '2027-01-15', { correctsId: 'c' });
    expect(checkOdometerReading(typo, fix, now)).toBeNull();
    const fixed = [...typo, r('d', 101_800, '2027-01-15', { correctsId: 'c', receivedAt: at('2027-01-16') })];
    expect(effectiveReadings(fixed).map((x) => x.id)).toEqual(['a', 'b', 'd']);
    expect(latestReading(fixed)?.readingKm).toBe(101_800);
    // A reading can't be corrected twice; the correction is corrected instead.
    expect(checkOdometerReading(fixed, candidate(1, '2027-01-15', { correctsId: 'c' }), now)).toMatchObject({
      code: 'unknown_correction',
    });
  });

  it('rejects future times, fractions and negative numbers', () => {
    expect(checkOdometerReading(history, candidate(200_000, '2027-02-02'), now)).toMatchObject({
      code: 'future',
    });
    expect(checkOdometerReading(history, candidate(101_600.5, '2027-01-20'), now)).toMatchObject({
      code: 'invalid',
    });
    expect(checkOdometerReading(history, candidate(-1, '2027-01-20'), now)).toMatchObject({
      code: 'invalid',
    });
  });
});

describe('CSV', () => {
  it('reads comma files with a BOM, CRLF, quotes and spreadsheet row numbers', () => {
    const text =
      '\uFEFFRegistration,Fleet number,Notes\r\nND 123-456,T01,"Says ""hi"", twice"\r\n\r\nCA 1,T02,"two\nlines"\r\nGP 9,T03,\r\n';
    const res = parseCsv(text);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.delimiter).toBe(',');
    expect(res.headers).toEqual(['registration', 'fleet_number', 'notes']);
    expect(res.rows).toEqual([
      { row: 2, values: { registration: 'ND 123-456', fleet_number: 'T01', notes: 'Says "hi", twice' } },
      { row: 4, values: { registration: 'CA 1', fleet_number: 'T02', notes: 'two\nlines' } },
      { row: 6, values: { registration: 'GP 9', fleet_number: 'T03', notes: '' } },
    ]);
  });

  it('detects semicolon files (Excel on South African settings)', () => {
    const res = parseCsv('registration;payload_kg\nND 1;34000,5\n');
    expect(res).toMatchObject({ ok: true, delimiter: ';', rows: [{ values: { payload_kg: '34000,5' } }] });
  });

  it('explains files it can’t read', () => {
    expect(parseCsv('')).toMatchObject({ ok: false, error: /empty/ });
    expect(parseCsv('a,b\n')).toMatchObject({ ok: false, error: /no rows/ });
    expect(parseCsv('a,a\n1,2\n')).toMatchObject({ ok: false, error: /twice/ });
    expect(parseCsv('a,\n1,2\n')).toMatchObject({ ok: false, error: /heading/ });
    expect(parseCsv('a\n"open\n')).toMatchObject({ ok: false, error: /never closed/ });
    expect(parseCsv('a\n"x"y\n')).toMatchObject({ ok: false, error: /after a closing quote/ });
    expect(parseCsv('a\n1,2\n')).toMatchObject({ ok: false, error: /more cells/ });
    expect(parseCsv('a\n1\n2\n3\n', { maxRows: 2 })).toMatchObject({ ok: false, error: /limit is 2/ });
    expect(parseCsv('a\n' + 'x'.repeat(200), { maxBytes: 100 })).toMatchObject({
      ok: false,
      error: /larger/,
    });
    expect(parseCsv('a\n\uFFFD\n')).toMatchObject({ ok: false, error: /UTF-8/ });
  });

  it('allows trailing empty cells from spreadsheets', () => {
    expect(parseCsv('a,b\n1,2,,\n')).toMatchObject({ ok: true, rows: [{ values: { a: '1', b: '2' } }] });
  });

  it('neutralises formulas and quotes when writing', () => {
    expect(escapeCsvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(escapeCsvCell('+27821234567')).toBe("'+27821234567");
    expect(escapeCsvCell('-5')).toBe("'-5");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('plain')).toBe('plain');
    expect(toCsv(['row', 'error'], [['2', 'Bad, very bad']])).toBe('row,error\r\n2,"Bad, very bad"\r\n');
  });
});

describe('local times in the organisation’s time zone', () => {
  it('converts Johannesburg wall-clock times to UTC and back', async () => {
    const { zonedLocalToUtc, utcToZonedLocal } = await import('@/domain/dates');
    expect(zonedLocalToUtc('2027-01-01T01:30', 'Africa/Johannesburg')?.toISOString()).toBe(
      '2026-12-31T23:30:00.000Z',
    );
    expect(utcToZonedLocal(new Date('2026-12-31T23:30:00Z'), 'Africa/Johannesburg')).toBe('2027-01-01T01:30');
    expect(zonedLocalToUtc('2027-02-30T10:00', 'Africa/Johannesburg')).toBeNull();
    expect(zonedLocalToUtc('yesterday', 'Africa/Johannesburg')).toBeNull();
    // Across a daylight-saving change elsewhere: London in summer is UTC+1.
    expect(zonedLocalToUtc('2027-07-01T12:00', 'Europe/London')?.toISOString()).toBe(
      '2027-07-01T11:00:00.000Z',
    );
  });
});
