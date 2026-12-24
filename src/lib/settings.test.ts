import { describe, expect, it } from 'vitest';
import {
  MAX_RECEIPT_NUMBER,
  draftFromSettings,
  normalisePrefix,
  parseReceiptNumber,
  validateSettingsDraft,
} from './settings';

const base = { receiptPrefix: 'RF', nextReceiptNumber: '1', defaultCurrency: 'USD' };

describe('normalisePrefix', () => {
  it('upper-cases and strips symbols', () => {
    expect(normalisePrefix(' shop! ')).toBe('SHOP');
  });

  it('turns spaces into single hyphens and trims edge hyphens', () => {
    expect(normalisePrefix('my  shop --x')).toBe('MY-SHOP-X');
    expect(normalisePrefix('-rf-')).toBe('RF');
  });

  it('keeps digits and hyphens', () => {
    expect(normalisePrefix('store-42')).toBe('STORE-42');
  });

  it('returns an empty string when nothing usable is left', () => {
    expect(normalisePrefix('!!!')).toBe('');
    expect(normalisePrefix('   ')).toBe('');
  });
});

describe('parseReceiptNumber', () => {
  it('parses plain digits', () => {
    expect(parseReceiptNumber('42')).toBe(42);
    expect(parseReceiptNumber(' 7 ')).toBe(7);
  });

  it('accepts a non-breaking space thousands separator', () => {
    expect(parseReceiptNumber('1\u202f000')).toBe(1000);
  });

  it('rejects decimals, signs and empty input', () => {
    expect(parseReceiptNumber('1.5')).toBeNull();
    expect(parseReceiptNumber('-3')).toBeNull();
    expect(parseReceiptNumber('+3')).toBeNull();
    expect(parseReceiptNumber('')).toBeNull();
    expect(parseReceiptNumber('abc')).toBeNull();
  });

  it('rejects zero and values above the cap', () => {
    expect(parseReceiptNumber('0')).toBeNull();
    expect(parseReceiptNumber(String(MAX_RECEIPT_NUMBER + 1))).toBeNull();
    expect(parseReceiptNumber('999999999999999999999')).toBeNull();
  });
});

describe('validateSettingsDraft', () => {
  it('accepts a clean draft unchanged', () => {
    const result = validateSettingsDraft(base);
    expect(result.ok).toBe(true);
    expect(result.sanitised).toBe(false);
    expect(result.patch).toEqual({ receiptPrefix: 'RF', nextReceiptNumber: 1, defaultCurrency: 'USD' });
  });

  it('normalises what the user typed and flags it as sanitised', () => {
    const result = validateSettingsDraft({ ...base, receiptPrefix: ' corner ', defaultCurrency: 'eur' });
    expect(result.ok).toBe(true);
    expect(result.sanitised).toBe(true);
    expect(result.patch.receiptPrefix).toBe('CORNER');
    expect(result.patch.defaultCurrency).toBe('EUR');
  });

  it('reports every invalid field at once', () => {
    const result = validateSettingsDraft({ receiptPrefix: '***', nextReceiptNumber: '0', defaultCurrency: 'ZZZ' });
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual([
      'defaultCurrency',
      'nextReceiptNumber',
      'receiptPrefix',
    ]);
    expect(result.patch).toEqual({});
  });

  it('does not silently fall back to USD for an unknown currency', () => {
    const result = validateSettingsDraft({ ...base, defaultCurrency: 'US' });
    expect(result.errors.defaultCurrency).toBeDefined();
    expect(result.patch.defaultCurrency).toBeUndefined();
  });

  it('rejects a prefix longer than 16 characters', () => {
    const result = validateSettingsDraft({ ...base, receiptPrefix: 'X'.repeat(17) });
    expect(result.ok).toBe(false);
    expect(result.errors.receiptPrefix).toMatch(/16/);
  });

  it('refuses to move the counter backwards', () => {
    const result = validateSettingsDraft({ ...base, nextReceiptNumber: '3' }, { nextReceiptNumber: 5 });
    expect(result.ok).toBe(false);
    expect(result.errors.nextReceiptNumber).toMatch(/cannot go below 5/);
    expect(result.patch.nextReceiptNumber).toBeUndefined();
  });

  it('allows raising the counter and keeping it where it is', () => {
    expect(validateSettingsDraft({ ...base, nextReceiptNumber: '5' }, { nextReceiptNumber: 5 }).ok).toBe(true);
    expect(
      validateSettingsDraft({ ...base, nextReceiptNumber: '9' }, { nextReceiptNumber: 5 }).patch
        .nextReceiptNumber,
    ).toBe(9);
  });

  it('ignores a corrupt stored counter when checking', () => {
    const result = validateSettingsDraft(
      { ...base, nextReceiptNumber: '2' },
      { nextReceiptNumber: Number.NaN },
    );
    expect(result.ok).toBe(true);
  });
});

describe('draftFromSettings', () => {
  it('renders the counter as an editable string', () => {
    expect(
      draftFromSettings({ receiptPrefix: 'SHOP', nextReceiptNumber: 12, defaultCurrency: 'EUR' }),
    ).toEqual({ receiptPrefix: 'SHOP', nextReceiptNumber: '12', defaultCurrency: 'EUR' });
  });

  it('round-trips through validation', () => {
    const draft = draftFromSettings({ receiptPrefix: 'SHOP', nextReceiptNumber: 12, defaultCurrency: 'EUR' });
    expect(validateSettingsDraft(draft).patch).toEqual({
      receiptPrefix: 'SHOP',
      nextReceiptNumber: 12,
      defaultCurrency: 'EUR',
    });
  });
});
