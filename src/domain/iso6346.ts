// ISO 6346 container numbers: 3-letter owner code, category letter (U freight container,
// J detachable equipment, Z trailer or chassis), 6-digit serial, 1 check digit.
// A wrong or missing check digit is a warning, never a rejection (CLAUDE.md, SA defaults).

/** Letter values skip 11, 22 and 33 (multiples of 11). */
const LETTER_VALUES: Record<string, number> = (() => {
  const values: Record<string, number> = {};
  let v = 10;
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (v % 11 === 0) v++;
    values[ch] = v++;
  }
  return values;
})();

const SHAPE = /^([A-Z]{3})([UJZ])(\d{6})(\d)?$/;

export interface ContainerNumber {
  owner: string;
  category: 'U' | 'J' | 'Z';
  serial: string;
  /** As entered; null when it was left off. */
  checkDigit: string | null;
  expectedCheckDigit: string;
  /** True when entered and correct, false when entered and wrong, null when left off. */
  checkDigitValid: boolean | null;
}

/** Upper case, without spaces, hyphens, dots or slashes. */
export function compactContainerNumber(input: string): string {
  return input.toUpperCase().replace(/[\s\-./]/g, '');
}

/** The check digit for the first 10 characters (owner, category, serial). */
export function iso6346CheckDigit(first10: string): string {
  const s = compactContainerNumber(first10);
  if (!/^[A-Z]{4}\d{6}$/.test(s)) throw new Error('Expected 4 letters and 6 digits.');
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = s[i]!;
    const value = i < 4 ? LETTER_VALUES[ch]! : Number(ch);
    sum += value * 2 ** i;
  }
  return String((sum % 11) % 10);
}

/** Parse a container number typed any common way. Null when the shape is wrong. */
export function parseContainerNumber(input: string): ContainerNumber | null {
  const m = SHAPE.exec(compactContainerNumber(input));
  if (!m) return null;
  const [, owner, category, serial, checkDigit] = m;
  const expected = iso6346CheckDigit(`${owner}${category}${serial}`);
  return {
    owner: owner!,
    category: category as ContainerNumber['category'],
    serial: serial!,
    checkDigit: checkDigit ?? null,
    expectedCheckDigit: expected,
    checkDigitValid: checkDigit === undefined ? null : checkDigit === expected,
  };
}

/** Display form, `ABCU 123456 7`. Without a check digit: `ABCU 123456`. */
export function formatContainerNumber(n: ContainerNumber): string {
  const base = `${n.owner}${n.category} ${n.serial}`;
  return n.checkDigit === null ? base : `${base} ${n.checkDigit}`;
}

/** The 10-character key search matches on, so `ABCU123456`, `abcu 123456 7` and `ABCU-123456-0` all find the same box. */
export function containerSearchKey(input: string): string | null {
  const n = parseContainerNumber(input);
  return n ? `${n.owner}${n.category}${n.serial}` : null;
}

export interface ContainerNumberCheck {
  /** False only when the shape is wrong: that is the one case the input can't be stored. */
  ok: boolean;
  formatted: string | null;
  warnings: string[];
}

export function checkContainerNumber(input: string): ContainerNumberCheck {
  const n = parseContainerNumber(input);
  if (!n)
    return {
      ok: false,
      formatted: null,
      warnings: ['A container number is 4 letters (the 4th is U, J or Z) and 6 digits, then a check digit.'],
    };
  const warnings: string[] = [];
  if (n.checkDigitValid === null)
    warnings.push(`No check digit entered. It should be ${n.expectedCheckDigit}.`);
  else if (!n.checkDigitValid)
    warnings.push(
      `The check digit doesn't match: expected ${n.expectedCheckDigit}, entered ${n.checkDigit}. Check the number on the box.`,
    );
  return { ok: true, formatted: formatContainerNumber(n), warnings };
}
