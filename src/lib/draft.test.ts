import { describe, expect, it } from 'vitest';
import { currencyForTemplate, resolveSettings, startReceiptFromTemplate, templateSummary } from './draft';
import { createSettings } from './defaults';
import { getTemplate } from './templates';
import type { CatalogItem } from '@/types';

const coffee = getTemplate('coffee-bar')!;

function catalogItem(over: Partial<CatalogItem> = {}): CatalogItem {
  return {
    id: over.id ?? 'cat-1',
    name: over.name ?? 'Flat white',
    sku: over.sku ?? '',
    price: over.price ?? 400,
    taxCategory: over.taxCategory ?? 'standard',
    createdAt: 0,
    updatedAt: 0,
  };
}

describe('resolveSettings', () => {
  it('returns usable defaults when nothing is stored', () => {
    expect(resolveSettings(null).nextReceiptNumber).toBe(1);
    expect(resolveSettings(undefined).receiptPrefix).toBe('RF');
  });

  it('keeps stored values and fills missing nested pieces', () => {
    const resolved = resolveSettings({
      receiptPrefix: 'ACME',
      nextReceiptNumber: 12,
      printer: { marginTop: 1, marginBottom: 1, marginLeft: 0, marginRight: 0, scale: 90 },
    });
    expect(resolved.receiptPrefix).toBe('ACME');
    expect(resolved.nextReceiptNumber).toBe(12);
    expect(resolved.printer.scale).toBe(90);
    expect(resolved.catalog).toEqual([]);
  });
});

describe('startReceiptFromTemplate', () => {
  it('numbers the receipt from settings and advances the counter', () => {
    const { receipt, counterUpdate } = startReceiptFromTemplate({
      template: coffee,
      settings: createSettings({ receiptPrefix: 'CAFE', nextReceiptNumber: 42 }),
    });
    expect(receipt.meta.receiptNumber).toBe('CAFE-000042');
    expect(counterUpdate).toEqual({ receiptPrefix: 'CAFE', nextReceiptNumber: 43 });
  });

  it('starts as a draft seeded with the template business', () => {
    const { receipt } = startReceiptFromTemplate({ template: coffee });
    expect(receipt.status).toBe('draft');
    expect(receipt.templateId).toBe('coffee-bar');
    expect(receipt.business.name).toBe('Roastery Coffee Bar');
    expect(receipt.layout.paperSize).toBe('80mm');
    expect(receipt.extras.thankYou).toBe('See you tomorrow!');
  });

  it('uses the settings currency by default and honours an override', () => {
    const settings = createSettings({ defaultCurrency: 'EUR' });
    expect(startReceiptFromTemplate({ template: coffee, settings }).receipt.currency.code).toBe('EUR');
    expect(startReceiptFromTemplate({ template: coffee, settings, currency: 'GBP' }).receipt.currency.code).toBe(
      'GBP',
    );
    expect(currencyForTemplate(coffee, settings)).toBe('EUR');
  });

  it('re-prices sample lines from the catalog', () => {
    const { receipt } = startReceiptFromTemplate({
      template: coffee,
      catalog: [catalogItem({ name: 'Flat white', price: 425 })],
    });
    expect(receipt.lineItems[0].unitPrice).toBe(425);
    expect(receipt.lineItems[1].unitPrice).toBe(420);
  });

  it('keeps tax lines and does not alias the template', () => {
    const { receipt } = startReceiptFromTemplate({ template: coffee });
    expect(receipt.totals.taxes[0].rate).toBe(8);
    receipt.lineItems[0].description = 'Mutated';
    expect(getTemplate('coffee-bar')!.sampleItems[0].description).toBe('Flat white');
  });

  it('records the template tax name and paper size', () => {
    const { receipt } = startReceiptFromTemplate({ template: coffee });
    expect(receipt.templateDefaults).toEqual({ taxName: 'Sales tax', paperSize: '80mm' });
  });

  it('does not let a caller mutate the gallery through the returned receipt', () => {
    const first = startReceiptFromTemplate({ template: getTemplate('bistro')! }).receipt;
    const second = startReceiptFromTemplate({ template: getTemplate('bistro')! }).receipt;
    first.totals.taxes[0].rate = 99;
    expect(second.totals.taxes[0].rate).toBe(20);
  });
});

describe('templateSummary', () => {
  it('summarises paper size, line count and tax', () => {
    expect(templateSummary(coffee)).toBe('80mm · 3 lines · Sales tax 8%');
  });

  it('says no tax for the blank template', () => {
    expect(templateSummary(getTemplate('blank')!)).toBe('80mm · 0 lines · no tax');
  });
});
