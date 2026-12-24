import { describe, expect, it } from 'vitest';
import {
  minorToInputString,
  multiplyMinor,
  parseToMinor,
  percentOfMinor,
  roundMinor,
  sumMinor,
  taxFromInclusive,
} from './money';
import { formatMinor } from './format';

describe('money', () => {
  it('rounds half away from zero', () => {
    expect(roundMinor(2.5)).toBe(3);
    expect(roundMinor(-2.5)).toBe(-3);
    expect(roundMinor(2.49)).toBe(2);
    expect(roundMinor(1e-9)).toBe(0);
  });

  it('multiplies minor units by fractional quantities', () => {
    expect(multiplyMinor(1999, 3)).toBe(5997);
    expect(multiplyMinor(1999, 0.5)).toBe(1000); // 999.5 -> 1000
    expect(multiplyMinor(333, 3)).toBe(999);
  });

  it('applies percentages without float drift', () => {
    expect(percentOfMinor(1000, 7.5)).toBe(75);
    expect(percentOfMinor(999, 7.5)).toBe(75); // 74.925
    expect(percentOfMinor(0, 20)).toBe(0);
  });

  it('extracts inclusive tax', () => {
    // 1200 gross at 20% inclusive -> 200 tax
    expect(taxFromInclusive(1200, 20)).toBe(200);
    // 10000 at 7% -> 654.205... -> 654
    expect(taxFromInclusive(10000, 7)).toBe(654);
    expect(taxFromInclusive(1000, 0)).toBe(0);
  });

  it('sums safely', () => {
    expect(sumMinor([1, 2, 3.4])).toBe(6);
    expect(sumMinor([])).toBe(0);
  });

  it('parses and serialises user input', () => {
    expect(parseToMinor('12.34', 2)).toBe(1234);
    expect(parseToMinor('12,34', 2)).toBe(1234);
    expect(parseToMinor('1 234.5', 2)).toBe(123450);
    expect(parseToMinor('12', 2)).toBe(1200);
    expect(parseToMinor('', 2)).toBe(0);
    expect(parseToMinor('abc', 2)).toBe(0);
    expect(parseToMinor('1500', 0)).toBe(1500);
    expect(parseToMinor('12.99', 0)).toBe(12);
    expect(parseToMinor('12,9', 0)).toBe(12);
    expect(minorToInputString(1234, 2)).toBe('12.34');
    expect(minorToInputString(-5, 2)).toBe('-0.05');
    expect(minorToInputString(1500, 0)).toBe('1500');
    expect(minorToInputString(100, 2)).toBe('1.00');
  });

  it('formats zero-decimal and 2-decimal currencies', () => {
    expect(formatMinor(1234, { code: 'USD', thousands: ',', decimal: '.', symbolPosition: 'before' })).toBe('$12.34');
    expect(formatMinor(1234, { code: 'XAF', thousands: ' ', decimal: '.', symbolPosition: 'after' })).toBe(
      '1 234 FCFA',
    );
    expect(formatMinor(1234, { code: 'JPY', thousands: ',', decimal: '.', symbolPosition: 'before' })).toBe('¥1,234');
    expect(formatMinor(123456789, { code: 'EUR', thousands: '.', decimal: ',', symbolPosition: 'after' })).toBe(
      '1.234.567,89 €',
    );
    expect(formatMinor(-1234, { code: 'USD', thousands: ',', decimal: '.' })).toBe('-$12.34');
    expect(formatMinor(1000, { code: 'USD', plain: true })).toBe('10.00');
  });
});
