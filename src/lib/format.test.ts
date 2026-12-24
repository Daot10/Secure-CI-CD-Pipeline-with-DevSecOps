import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatTimestamp } from './format';
import { currencyDecimals, getCurrency, searchCurrencies } from './currencies';
import type { CurrencyConfig } from '@/types';

const usd: CurrencyConfig = { code: 'USD', symbolPosition: 'before', thousands: ',', decimal: '.' };
const eur: CurrencyConfig = { code: 'EUR', symbolPosition: 'after', thousands: '.', decimal: ',' };
const xaf: CurrencyConfig = { code: 'XAF', symbolPosition: 'after', thousands: ' ', decimal: '.' };

describe('currency metadata', () => {
  it('knows zero-decimal currencies', () => {
    expect(currencyDecimals('XAF')).toBe(0);
    expect(currencyDecimals('XOF')).toBe(0);
    expect(currencyDecimals('JPY')).toBe(0);
    expect(currencyDecimals('EUR')).toBe(2);
    expect(currencyDecimals('KWD')).toBe(3);
    expect(getCurrency('usd').code).toBe('USD');
    expect(getCurrency('nope').code).toBe('USD');
  });

  it('searches by code and name', () => {
    expect(searchCurrencies('franc').some((c) => c.code === 'XAF')).toBe(true);
    expect(searchCurrencies('eur')[0].code).toBe('EUR');
    expect(searchCurrencies('').length).toBeGreaterThan(50);
  });
});

describe('money formatting with configs', () => {
  it('formats with the configured separators', () => {
    expect(formatMoney(123456789, usd)).toBe('$1,234,567.89');
    expect(formatMoney(123456789, eur)).toBe('1.234.567,89 €');
    expect(formatMoney(1500, xaf)).toBe('1 500 FCFA');
  });

  it('omits decimals for zero-decimal currencies', () => {
    expect(formatMoney(1500, { ...xaf, symbolPosition: 'before' })).toBe('FCFA 1 500');
    expect(formatMoney(0, xaf)).toBe('0 FCFA');
  });
});

describe('date formatting', () => {
  it('formats all supported styles', () => {
    expect(formatDate('2024-03-09', 'DD/MM/YYYY')).toBe('09/03/2024');
    expect(formatDate('2024-03-09', 'MM/DD/YYYY')).toBe('03/09/2024');
    expect(formatDate('2024-03-09', 'ISO')).toBe('2024-03-09');
    expect(formatDate('', 'ISO')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatTimestamp(0)).toBeTruthy();
  });
});
