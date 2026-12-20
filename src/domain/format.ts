// Numbers and money as South Africans write them in business: 1,234,567 and R1,234.56.
// Built by hand rather than from the locale, because ICU versions differ between Node and
// browsers (recent ICU gives "1 234 567" and "R 1 234,56" for en-ZA), which would also make
// server and browser render differently.

/** Whole number with comma thousands separators: 1234567 → "1,234,567". */
export function formatInteger(n: number): string {
  const digits = Math.trunc(Math.abs(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 && Math.trunc(n) !== 0 ? `-${digits}` : digits;
}

/** A quantity with its unit, or "—" when there is none: 34000, 'kg' → "34,000 kg". Never shows 0 for missing. */
export function formatQuantity(n: number | null | undefined, unit: string): string {
  return n === null || n === undefined ? '—' : `${formatInteger(n)} ${unit}`;
}

/** Integer cents as rand: 123456 → "R1,234.56"; -5000 → "-R50.00". */
export function formatZar(cents: number): string {
  if (!Number.isInteger(cents)) throw new Error('Money is integer cents.');
  const abs = Math.abs(cents);
  const text = `R${formatInteger(Math.floor(abs / 100))}.${String(abs % 100).padStart(2, '0')}`;
  return cents < 0 ? `-${text}` : text;
}
