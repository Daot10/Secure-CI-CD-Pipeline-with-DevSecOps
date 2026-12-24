import { db } from './db';
import { createSettings } from '@/lib/defaults';
import { resolveSettings, startReceiptFromTemplate } from '@/lib/draft';
import type { Receipt, Settings, Template } from '@/types';

/**
 * Dexie-backed persistence for the app.
 *
 * Kept out of `src/lib` on purpose: those modules are pure and run in tests
 * without IndexedDB. Everything here is async and may throw (quota, blocked
 * upgrade, private-mode browsers), so callers must handle failures.
 */

/** Load settings, creating and storing the defaults on first launch. */
export async function loadSettings(): Promise<Settings> {
  const stored = await db.settings.get('app');
  if (stored) return resolveSettings(stored);
  const fresh = createSettings({ updatedAt: Date.now() });
  await db.settings.put(fresh);
  return fresh;
}

/**
 * Persist settings fields. The row is merged over what is stored so two
 * callers writing different fields do not clobber each other.
 */
export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await loadSettings();
  const next: Settings = { ...current, ...patch, id: 'app', updatedAt: Date.now() };
  await db.settings.put(next);
  return next;
}

export interface CreateReceiptOptions {
  template: Template;
  /** Settings to number and price from; loaded from the DB when omitted. */
  settings?: Settings | null;
}

/**
 * Create and store a receipt in one transaction.
 *
 * The receipt and the advanced counter are written together: if either write
 * fails the transaction rolls back, so a number is never consumed without a
 * receipt (or a receipt saved without consuming its number).
 */
export async function createReceipt({ template, settings }: CreateReceiptOptions): Promise<Receipt> {
  const current = settings ?? (await loadSettings());
  const { receipt, counterUpdate } = startReceiptFromTemplate({
    template,
    settings: current,
    catalog: current.catalog,
    currency: current.defaultCurrency,
  });

  await db.transaction('rw', db.receipts, db.settings, async () => {
    await db.receipts.put(receipt);
    await db.settings.put({
      ...current,
      ...counterUpdate,
      id: 'app',
      updatedAt: Date.now(),
    });
  });

  return receipt;
}

/**
 * Delete one receipt by id. Deleting something already gone is not an error,
 * so a double click in the UI resolves quietly.
 */
export async function deleteReceipt(id: string): Promise<void> {
  await db.receipts.delete(id);
}

/** Most recently edited receipts, newest first. */
export async function listReceipts(limit = 20): Promise<Receipt[]> {
  const rows = await db.receipts.orderBy('updatedAt').reverse().toArray();
  return rows.slice(0, limit);
}
