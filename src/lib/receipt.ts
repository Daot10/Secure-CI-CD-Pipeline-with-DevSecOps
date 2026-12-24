import { createBusinessProfile, formatReceiptNumber } from './defaults';
import type { BusinessProfile, CatalogItem, Receipt, Settings, Template } from '@/types';

/**
 * Helpers that turn a template selection into an editable receipt.
 *
 * Pure functions only (no Dexie import) so they run in tests and in the store.
 */

/** Business profile seeded from a template's defaults, minus a few overrides. */
export function businessFromTemplate(
  template: Template,
  over: Partial<BusinessProfile> = {},
): BusinessProfile {
  const defaults = template.businessDefaults;
  return createBusinessProfile({
    name: defaults.name ?? '',
    addressLines: [...(defaults.addressLines ?? [])],
    phone: defaults.phone ?? '',
    email: defaults.email ?? '',
    website: defaults.website ?? '',
    logoId: defaults.logoId ?? 'minimal',
    headerMode: defaults.headerMode ?? 'text',
    ...over,
  });
}

export interface ReceiptNumberState {
  prefix: string;
  next: number;
}

/**
 * The receipt number for the next receipt, plus the state the caller should
 * persist afterwards. The counter never goes backwards, even if the stored
 * `nextReceiptNumber` is corrupt (zero, negative or NaN).
 */
export function takeReceiptNumber(settings: Pick<Settings, 'receiptPrefix' | 'nextReceiptNumber'>): {
  number: string;
  prefix: string;
  next: number;
} {
  const prefix = (settings.receiptPrefix || 'RF').trim() || 'RF';
  const current = Number.isFinite(settings.nextReceiptNumber)
    ? Math.max(1, Math.floor(settings.nextReceiptNumber))
    : 1;
  return {
    number: formatReceiptNumber(prefix, current),
    prefix,
    next: current + 1,
  };
}

/** Search the catalog for an item matching a sample line, by SKU then name. */
export function findCatalogMatch(
  line: { sku?: string; description: string },
  catalog: readonly CatalogItem[],
): CatalogItem | undefined {
  const sku = (line.sku ?? '').trim().toLowerCase();
  if (sku) {
    const bySku = catalog.find((c) => c.sku.trim().toLowerCase() === sku);
    if (bySku) return bySku;
  }
  const name = line.description.trim().toLowerCase();
  if (!name) return undefined;
  return catalog.find((c) => c.name.trim().toLowerCase() === name);
}

/**
 * Sample lines from a template, re-priced from the catalog where a match
 * exists. Quantities and notes are kept as authored in the template.
 */
export function repriceFromCatalog(receipt: Receipt, catalog: readonly CatalogItem[]): Receipt {
  if (catalog.length === 0) return receipt;
  const lineItems = receipt.lineItems.map((item) => {
    const match = findCatalogMatch(item, catalog);
    return match ? { ...item, unitPrice: match.price } : item;
  });
  const changed = lineItems.some((item, i) => item.unitPrice !== receipt.lineItems[i].unitPrice);
  return changed ? { ...receipt, lineItems } : receipt;
}
