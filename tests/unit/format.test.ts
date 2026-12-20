// Numbers and money in the South African business style, independent of the ICU version.
import { describe, expect, it } from 'vitest';
import { formatInteger, formatQuantity, formatZar } from '@/domain/format';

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
