import { CURRENCIES, getCurrency } from './currencies';
import type { Settings } from '@/types';

/**
 * Validation for the fields a user can edit in the Settings panel.
 *
 * Pure functions only (no Dexie import) so the form and the store share one
 * source of truth and the rules are unit-testable without IndexedDB.
 *
 * Everything returns a **partial** settings patch: only the validated fields
 * are included, so the store's merge logic never clobbers unrelated settings.
 */

export interface SettingsDraft {
  receiptPrefix: string;
  nextReceiptNumber: string;
  defaultCurrency: string;
}

export type SettingsField = keyof SettingsDraft;

export interface SettingsValidation {
  /** Fields that passed validation, ready to hand to `saveSettings`. */
  patch: Partial<Pick<Settings, 'receiptPrefix' | 'nextReceiptNumber' | 'defaultCurrency'>>;
  /** Fields whose value needed normalising (whitespace, case, symbols). */
  sanitised: boolean;
  errors: Partial<Record<SettingsField, string>>;
  ok: boolean;
}

/** Highest number the counter form accepts; keeps receipt numbers printable. */
export const MAX_RECEIPT_NUMBER = 999_999_999;

/**
 * Normalise a receipt prefix the same way receipts are numbered:
 * upper case, letters/digits/hyphen only.
 */
export function normalisePrefix(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Parse the counter field; returns `null` when it is not a usable number. */
export function parseReceiptNumber(input: string): number | null {
  const trimmed = input.trim().replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_RECEIPT_NUMBER) return null;
  return value;
}

/** Pre-fill the form from stored settings. */
export function draftFromSettings(settings: Pick<Settings, 'receiptPrefix' | 'nextReceiptNumber' | 'defaultCurrency'>): SettingsDraft {
  return {
    receiptPrefix: settings.receiptPrefix,
    nextReceiptNumber: String(settings.nextReceiptNumber),
    defaultCurrency: settings.defaultCurrency,
  };
}

/**
 * Validate an edited draft.
 *
 * `current` is the stored next number: lowering the counter below an already
 * issued number would hand out duplicates, so it is rejected.
 */
export function validateSettingsDraft(
  draft: SettingsDraft,
  current?: Pick<Settings, 'nextReceiptNumber'> | null,
): SettingsValidation {
  const errors: SettingsValidation['errors'] = {};
  const patch: SettingsValidation['patch'] = {};

  const prefix = normalisePrefix(draft.receiptPrefix);
  if (!prefix) {
    errors.receiptPrefix = 'Enter at least one letter or digit, e.g. RF.';
  } else if (prefix.length > 16) {
    errors.receiptPrefix = 'Use 16 characters or fewer.';
  } else {
    patch.receiptPrefix = prefix;
  }

  const next = parseReceiptNumber(draft.nextReceiptNumber);
  if (next === null) {
    errors.nextReceiptNumber = `Enter a whole number between 1 and ${MAX_RECEIPT_NUMBER}.`;
  } else if (current && Number.isFinite(current.nextReceiptNumber) && next < current.nextReceiptNumber) {
    errors.nextReceiptNumber = `Already issued up to ${current.nextReceiptNumber - 1}; the counter cannot go below ${current.nextReceiptNumber}.`;
  } else {
    patch.nextReceiptNumber = next;
  }

  const currency = draft.defaultCurrency.trim().toUpperCase();
  // Exact match only: `getCurrency` silently falls back to USD on typos.
  const known = CURRENCIES.some((c) => c.code === currency);
  if (!known) {
    errors.defaultCurrency = 'Pick a currency from the list.';
  } else {
    patch.defaultCurrency = getCurrency(currency).code;
  }

  const sanitised =
    (patch.receiptPrefix !== undefined && patch.receiptPrefix !== draft.receiptPrefix) ||
    (patch.nextReceiptNumber !== undefined &&
      patch.nextReceiptNumber !== Number(draft.nextReceiptNumber.trim())) ||
    (patch.defaultCurrency !== undefined && patch.defaultCurrency !== draft.defaultCurrency);

  return { patch, sanitised, errors, ok: Object.keys(errors).length === 0 };
}
