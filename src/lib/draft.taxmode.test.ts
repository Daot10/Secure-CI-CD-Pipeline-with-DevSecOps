import { describe, expect, it } from 'vitest';
import { startReceiptFromTemplate, taxModeForTemplate } from './draft';
import { createSettings } from './defaults';
import { getTemplate } from './templates';

describe('taxModeForTemplate', () => {
  it('defaults to exclusive when the template says nothing', () => {
    expect(taxModeForTemplate(getTemplate('coffee-bar')!)).toBe('exclusive');
  });

  it('honours an explicit mode rather than guessing from the tax name', () => {
    const bistro = { ...getTemplate('bistro')!, taxMode: 'inclusive' as const };
    expect(taxModeForTemplate(bistro)).toBe('inclusive');
  });

  it('reads the mode shipped by the built-in bistro template', () => {
    // The bistro quotes UK menu prices, so the seed itself must declare TTC.
    expect(getTemplate('bistro')!.taxMode).toBe('inclusive');
    expect(taxModeForTemplate(getTemplate('bistro')!)).toBe('inclusive');
  });
});

describe('startReceiptFromTemplate tax mode', () => {
  it('carries an inclusive template through to the receipt totals', () => {
    const { receipt } = startReceiptFromTemplate({ template: getTemplate('bistro')! });
    expect(receipt.totals.taxMode).toBe('inclusive');
  });

  it('keeps exclusive for templates without an explicit mode', () => {
    const { receipt } = startReceiptFromTemplate({ template: getTemplate('coffee-bar')! });
    expect(receipt.totals.taxMode).toBe('exclusive');
  });

  it('always consumes the number so it is never handed out twice', () => {
    const { consumedNumber, counterUpdate } = startReceiptFromTemplate({
      template: getTemplate('coffee-bar')!,
      settings: createSettings({ nextReceiptNumber: 9 }),
    });
    expect(consumedNumber).toBe(true);
    expect(counterUpdate.nextReceiptNumber).toBe(10);
  });
});
