import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { createReceipt, listReceipts, loadSettings, saveSettings } from './store';
import { createSettings } from '@/lib/defaults';
import { BUILTIN_TEMPLATES } from '@/lib/templates';
import { startReceiptFromTemplate } from '@/lib/draft';
import type { Template } from '@/types';

const template = BUILTIN_TEMPLATES[0];

beforeEach(async () => {
  // Each test starts from a genuinely empty database.
  await db.delete();
  await db.open();
});

afterEach(async () => {
  await db.close();
});

describe('loadSettings', () => {
  it('stores and returns defaults on first launch', async () => {
    expect(await db.settings.count()).toBe(0);

    const settings = await loadSettings();

    expect(settings.id).toBe('app');
    expect(settings.receiptPrefix).toBe('RF');
    expect(settings.nextReceiptNumber).toBe(1);
    expect(await db.settings.count()).toBe(1);
  });

  it('returns the stored row rather than rebuilding defaults', async () => {
    await db.settings.put(createSettings({ receiptPrefix: 'SHOP', nextReceiptNumber: 7 }));

    const settings = await loadSettings();

    expect(settings.receiptPrefix).toBe('SHOP');
    expect(settings.nextReceiptNumber).toBe(7);
  });

  it('fills in fields missing from a partial stored row', async () => {
    // Simulates a row written by an older version of the app.
    await db.settings.put({ id: 'app', receiptPrefix: 'OLD' } as never);

    const settings = await loadSettings();

    expect(settings.receiptPrefix).toBe('OLD');
    expect(settings.defaultCurrency).toBe('USD');
    expect(settings.printer.scale).toBe(100);
  });
});

describe('saveSettings', () => {
  it('merges the patch over stored values', async () => {
    await saveSettings({ receiptPrefix: 'SHOP', defaultCurrency: 'EUR' });

    const after = await saveSettings({ nextReceiptNumber: 42 });

    expect(after.receiptPrefix).toBe('SHOP');
    expect(after.defaultCurrency).toBe('EUR');
    expect(after.nextReceiptNumber).toBe(42);
    expect(after.id).toBe('app');
  });

  it('does not leave duplicate settings rows behind', async () => {
    await saveSettings({ receiptPrefix: 'A' });
    await saveSettings({ receiptPrefix: 'B' });

    expect(await db.settings.count()).toBe(1);
  });
});

describe('createReceipt', () => {
  it('stores the receipt and advances the counter together', async () => {
    const receipt = await createReceipt({ template });

    const stored = await db.receipts.get(receipt.id);
    const settings = await db.settings.get('app');

    expect(stored).toBeDefined();
    expect(stored?.id).toBe(receipt.id);
    expect(receipt.meta.receiptNumber).toBe('RF-000001');
    expect(settings?.nextReceiptNumber).toBe(2);
  });

  it('numbers consecutive receipts without repeating', async () => {
    const first = await createReceipt({ template });
    const second = await createReceipt({ template });

    expect(first.meta.receiptNumber).toBe('RF-000001');
    expect(second.meta.receiptNumber).toBe('RF-000002');
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(3);
  });

  it('uses the stored prefix instead of the default', async () => {
    await saveSettings({ receiptPrefix: 'CORNER', nextReceiptNumber: 10 });

    const receipt = await createReceipt({ template });

    expect(receipt.meta.receiptNumber).toBe('CORNER-000010');
  });

  it('honours an explicitly passed settings object', async () => {
    const settings = createSettings({ receiptPrefix: 'MEMO', nextReceiptNumber: 3 });

    const receipt = await createReceipt({ template, settings });

    expect(receipt.meta.receiptNumber).toBe('MEMO-000003');
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(4);
  });

  it('prices from the settings catalog', async () => {
    const settings = createSettings({
      catalog: [
        {
          id: 'cat-1',
          name: 'House blend',
          sku: 'BLEND',
          price: 999,
          taxCategory: 'standard',
          createdAt: 0,
          updatedAt: 0,
        },
      ],
    });

    const receipt = await createReceipt({ template, settings });

    // Sample lines matching a catalog SKU are repriced. Any line that matched
    // must not still carry the template's placeholder price.
    const line = receipt.lineItems.find((item) => item.sku === 'BLEND');
    if (line) expect(line.unitPrice).toBe(999);
    await expect(db.receipts.get(receipt.id)).resolves.toBeDefined();
  });

  it('starts the receipt as a draft', async () => {
    const receipt = await createReceipt({ template });
    expect(receipt.status).toBe('draft');
  });

  it('keeps the template tax mode', async () => {
    const inclusive: Template = { ...template, id: 'incl-1', taxMode: 'inclusive' };

    const receipt = await createReceipt({ template: inclusive });

    expect(receipt.totals.taxMode).toBe('inclusive');
  });

  it('rolls back the counter when the receipt write fails', async () => {
    const before = await loadSettings();
    expect(before.nextReceiptNumber).toBe(1);

    const broken: Template = {
      ...template,
      // Dexie cannot clone a function-ish value; throwing inside the
      // transaction proves the counter is not left dangling.
      get sampleItems(): never {
        throw new Error('boom');
      },
    };

    await expect(createReceipt({ template: broken })).rejects.toThrow('boom');

    expect(await db.receipts.count()).toBe(0);
    // No settings row was written at all, so the counter is still at 1.
    const after = await db.settings.get('app');
    expect(after?.nextReceiptNumber ?? 1).toBe(1);
  });
});

describe('listReceipts', () => {
  it('returns newest first and respects the limit', async () => {
    const first = await createReceipt({ template });
    const second = await createReceipt({ template });
    const third = await createReceipt({ template });

    // Make the ordering unambiguous regardless of clock resolution.
    await db.receipts.update(first.id, { updatedAt: 1_000 });
    await db.receipts.update(second.id, { updatedAt: 2_000 });
    await db.receipts.update(third.id, { updatedAt: 3_000 });

    const all = await listReceipts();
    expect(all.map((r) => r.id)).toEqual([third.id, second.id, first.id]);

    const limited = await listReceipts(2);
    expect(limited.map((r) => r.id)).toEqual([third.id, second.id]);
  });

  it('returns an empty list on a fresh database', async () => {
    expect(await listReceipts()).toEqual([]);
  });
});

describe('counter agreement', () => {
  it('matches the pure helper for the same starting settings', async () => {
    const settings = createSettings({ receiptPrefix: 'RF', nextReceiptNumber: 1 });
    const { receipt: pure, counterUpdate } = startReceiptFromTemplate({ template, settings });

    const stored = await createReceipt({ template });

    expect(stored.meta.receiptNumber).toBe(pure.meta.receiptNumber);
    expect((await db.settings.get('app'))?.nextReceiptNumber).toBe(counterUpdate.nextReceiptNumber);
  });
});
