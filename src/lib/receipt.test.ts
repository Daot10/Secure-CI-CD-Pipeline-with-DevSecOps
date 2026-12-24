import { describe, expect, it } from 'vitest';
import { buildReceiptFromTemplate, createLineItem, createMeta, createTotals, createPayment, createExtras, createCurrencyConfig, DEFAULT_LAYOUT, RECEIPT_VERSION } from './defaults';
import { businessFromTemplate, findCatalogMatch, repriceFromCatalog, takeReceiptNumber } from './receipt';
import { BUILTIN_TEMPLATES, getTemplate } from './templates';
import type { CatalogItem, Receipt } from '@/types';

function catalogItem(over: Partial<CatalogItem> = {}): CatalogItem {
  return {
    id: over.id ?? 'cat-1',
    name: over.name ?? 'Flat white',
    sku: over.sku ?? '',
    price: over.price ?? 0,
    taxCategory: over.taxCategory ?? 'standard',
    createdAt: 0,
    updatedAt: 0,
  };
}

function receiptWith(items: { description: string; sku?: string; unitPrice: number }[]): Receipt {
  return {
    id: 'rcpt-1',
    templateId: 'coffee-bar',
    templateName: 'Corner Coffee',
    category: 'food',
    status: 'final',
    version: RECEIPT_VERSION,
    meta: createMeta(),
    lineItems: items.map((i) => createLineItem(i)),
    totals: createTotals(),
    payment: createPayment(),
    extras: createExtras(),
    layout: DEFAULT_LAYOUT,
    currency: createCurrencyConfig('USD'),
    dateFormat: 'DD/MM/YYYY',
    language: 'en',
    business: businessFromTemplate(getTemplate('coffee-bar')!),
    createdAt: 0,
    updatedAt: 0,
  };
}

describe('businessFromTemplate', () => {
  it('copies the template business defaults', () => {
    const biz = businessFromTemplate(getTemplate('hardware-depot')!);
    expect(biz.name).toBe('Northfield Hardware');
    expect(biz.addressLines).toEqual(['48 Foundry Road', 'Northfield']);
    expect(biz.headerMode).toBe('text');
  });

  it('lets overrides win and fills the rest', () => {
    const biz = businessFromTemplate(getTemplate('bistro')!, { name: 'Custom Name', phone: '+44 1' });
    expect(biz.name).toBe('Custom Name');
    expect(biz.phone).toBe('+44 1');
    expect(biz.addressLines).toEqual(['19 Lantern Street', 'Old Town']);
  });

  it('does not alias the template address array', () => {
    const template = getTemplate('bistro')!;
    const biz = businessFromTemplate(template);
    biz.addressLines.push('Mutated');
    expect(template.businessDefaults.addressLines).toEqual(['19 Lantern Street', 'Old Town']);
    expect(getTemplate('bistro')!.businessDefaults.addressLines).toHaveLength(2);
  });

  it('handles the blank template', () => {
    const biz = businessFromTemplate(getTemplate('blank')!);
    expect(biz.name).toBe('');
    expect(biz.addressLines).toEqual([]);
  });
});

describe('takeReceiptNumber', () => {
  it('formats the next number and advances the counter', () => {
    const taken = takeReceiptNumber({ receiptPrefix: 'RF', nextReceiptNumber: 7 });
    expect(taken.number).toBe('RF-000007');
    expect(taken.next).toBe(8);
  });

  it('keeps a custom prefix and strips unsafe characters', () => {
    expect(takeReceiptNumber({ receiptPrefix: 'ac me#1', nextReceiptNumber: 1 }).number).toBe(
      'ACME1-000001',
    );
  });

  it('recovers from a corrupt counter', () => {
    expect(takeReceiptNumber({ receiptPrefix: 'RF', nextReceiptNumber: 0 }).number).toBe('RF-000001');
    expect(takeReceiptNumber({ receiptPrefix: 'RF', nextReceiptNumber: -9 }).number).toBe('RF-000001');
    expect(takeReceiptNumber({ receiptPrefix: 'RF', nextReceiptNumber: Number.NaN }).next).toBe(2);
  });

  it('falls back to RF for an empty prefix', () => {
    expect(takeReceiptNumber({ receiptPrefix: '   ', nextReceiptNumber: 3 }).number).toBe('RF-000003');
  });
});

describe('findCatalogMatch', () => {
  const catalog = [
    catalogItem({ name: 'Flat white', sku: 'C-01', price: 400 }),
    catalogItem({ id: 'cat-2', name: 'Almond croissant', price: 375 }),
  ];

  it('prefers a SKU match', () => {
    expect(findCatalogMatch({ sku: 'c-01', description: 'Coffee' }, catalog)?.price).toBe(400);
  });

  it('falls back to a case-insensitive name match', () => {
    expect(findCatalogMatch({ description: 'almond CROISSANT' }, catalog)?.price).toBe(375);
  });

  it('returns undefined when nothing matches', () => {
    expect(findCatalogMatch({ description: 'Iced filter' }, catalog)).toBeUndefined();
    expect(findCatalogMatch({ description: '' }, catalog)).toBeUndefined();
  });
});

describe('buildReceiptFromTemplate', () => {
  it('keeps sample prices and copies taxes with fresh ids', () => {
    const template = getTemplate('coffee-bar')!;
    const receipt = buildReceiptFromTemplate(template, {
      number: 'RF-000001',
      business: businessFromTemplate(template),
    });
    expect(receipt.lineItems.map((i) => i.unitPrice)).toEqual([380, 420, 350]);
    expect(receipt.totals.taxes).toHaveLength(1);
    expect(receipt.totals.taxes[0].id).not.toBe(template.taxes[0].id);
    expect(receipt.totals.taxes[0].rate).toBe(8);
  });

  it('adds the animal scene only for the flagship template', () => {
    const pet = getTemplate('pet-shop')!;
    expect(buildReceiptFromTemplate(pet, { number: 'RF-1', business: businessFromTemplate(pet) }).animal).toBeDefined();
    const cafe = getTemplate('coffee-bar')!;
    expect(buildReceiptFromTemplate(cafe, { number: 'RF-1', business: businessFromTemplate(cafe) }).animal).toBeUndefined();
  });

  it('does not alias template sample items', () => {
    const template = getTemplate('coffee-bar')!;
    const receipt = buildReceiptFromTemplate(template, { number: 'RF-1', business: businessFromTemplate(template) });
    receipt.lineItems[0].description = 'Mutated';
    expect(getTemplate('coffee-bar')!.sampleItems[0].description).toBe('Flat white');
  });

  it('produces an empty receipt for the blank template', () => {
    const blank = getTemplate('blank')!;
    const receipt = buildReceiptFromTemplate(blank, { number: 'RF-1', business: businessFromTemplate(blank) });
    expect(receipt.lineItems).toHaveLength(0);
    expect(receipt.totals.taxes).toHaveLength(0);
  });
});

describe('repriceFromCatalog', () => {
  const receipt = receiptWith([
    { description: 'Flat white', unitPrice: 380 },
    { description: 'Iced filter', unitPrice: 420 },
    { description: 'Almond croissant', sku: 'B-02', unitPrice: 350 },
  ]);
  const catalog = [
    catalogItem({ name: 'Flat white', price: 400 }),
    catalogItem({ id: 'cat-2', name: 'Almond croissant', sku: 'B-02', price: 375 }),
  ];

  it('replaces matched prices and leaves the rest alone', () => {
    const priced = repriceFromCatalog(receipt, catalog);
    expect(priced.lineItems.map((i) => i.unitPrice)).toEqual([400, 420, 375]);
  });

  it('keeps quantities and returns the same object when nothing matches', () => {
    expect(repriceFromCatalog(receipt, [])).toBe(receipt);
    expect(repriceFromCatalog(receipt, [catalogItem({ name: 'Nothing' })])).toBe(receipt);
    const priced = repriceFromCatalog(receipt, catalog);
    expect(priced.lineItems).toHaveLength(receipt.lineItems.length);
  });

  it('does not mutate the input receipt', () => {
    repriceFromCatalog(receipt, catalog);
    expect(receipt.lineItems[0].unitPrice).toBe(380);
  });
});

describe('the template library stays a valid gallery', () => {
  it('gives every template a resolvable id', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(getTemplate(t.id)?.name).toBe(t.name);
    }
  });

  it('builds a receipt from every template without throwing', () => {
    for (const t of BUILTIN_TEMPLATES) {
      const receipt = buildReceiptFromTemplate(getTemplate(t.id)!, {
        number: takeReceiptNumber({ receiptPrefix: 'RF', nextReceiptNumber: 1 }).number,
        business: businessFromTemplate(getTemplate(t.id)!),
      });
      expect(receipt.templateId).toBe(t.id);
      expect(receipt.lineItems).toHaveLength(t.sampleItems.length);
    }
  });
});
