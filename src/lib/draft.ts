import {
  buildReceiptFromTemplate,
  createSettings,
  createTotals,
  RECEIPT_VERSION,
} from './defaults';
import { businessFromTemplate, repriceFromCatalog, takeReceiptNumber } from './receipt';
import type { CatalogItem, Receipt, Settings, TaxMode, Template } from '@/types';

/**
 * Starting a new receipt from a template.
 *
 * Pure functions only (no Dexie import) so they run in tests and in the store.
 * The `Settings` object passed in must already be loaded by the caller; nothing
 * here persists the counter bump, it just tells you the next value.
 */

export interface StartReceiptInput {
  template: Template;
  /** Stored app settings; missing values fall back to a fresh settings object. */
  settings?: Partial<Settings> | null;
  /** Optional catalog used to re-price the template's sample lines. */
  catalog?: readonly CatalogItem[];
  /** Currency for the new receipt; defaults to the settings currency. */
  currency?: string;
}

export interface StartedReceipt {
  receipt: Receipt;
  /** Settings fields the caller should persist after saving the receipt. */
  counterUpdate: { receiptPrefix: string; nextReceiptNumber: number };
  /**
   * True when the receipt number counter advanced and the caller must persist
   * `counterUpdate` alongside the receipt. Always true: a started receipt owns
   * its number, so saving it without the bump would hand the same number out
   * twice.
   */
  consumedNumber: boolean;
}

/**
 * How a template's prices should be read.
 *
 * A template may declare `taxMode` explicitly; otherwise the convention is
 * that consumer-facing non-US templates quote tax-inclusive prices. Only an
 * explicit value wins — guessing from the tax name would silently change the
 * total a shop quoted.
 */
export function taxModeForTemplate(template: Template): TaxMode {
  return template.taxMode ?? 'exclusive';
}

/** Normalise stored settings so missing pieces never break receipt creation. */
export function resolveSettings(over: Partial<Settings> | null | undefined): Settings {
  const base = createSettings();
  if (!over) return base;
  return createSettings({
    ...base,
    ...over,
    catalog: over.catalog ?? base.catalog,
    profiles: over.profiles ?? base.profiles,
    printer: { ...base.printer, ...(over.printer ?? {}) },
  });
}

/**
 * Build an editable receipt from a template: business profile seeded from the
 * template defaults, taxes and sample lines copied, catalog prices applied and
 * the next receipt number taken from settings.
 *
 * The template numbers the receipt but does not advance anything by itself —
 * callers persist `counterUpdate` once the receipt is actually created.
 */
export function startReceiptFromTemplate({
  template,
  settings,
  catalog = [],
  currency,
}: StartReceiptInput): StartedReceipt {
  const resolved = resolveSettings(settings);
  const taken = takeReceiptNumber(resolved);

  const built = buildReceiptFromTemplate(template, {
    number: taken.number,
    business: businessFromTemplate(template),
    currency: currency ?? resolved.defaultCurrency,
    layout: template.layout,
  });

  // Catalog prices win over the template's placeholder prices.
  const repriced = repriceFromCatalog(built, catalog);

  const receipt: Receipt = {
    ...repriced,
    version: RECEIPT_VERSION,
    status: 'draft',
    totals: createTotals({ ...repriced.totals, taxMode: taxModeForTemplate(template) }),
    templateDefaults: {
      taxName: template.taxName,
      paperSize: template.layout.paperSize,
    },
  };

  return {
    receipt,
    counterUpdate: { receiptPrefix: taken.prefix, nextReceiptNumber: taken.next },
    consumedNumber: true,
  };
}

/** Currency code a new receipt should use for a given template + settings. */
export function currencyForTemplate(
  _template: Template,
  settings: Partial<Settings> | null | undefined,
): string {
  return resolveSettings(settings).defaultCurrency;
}

/** One-line summary of a template for the gallery list. */
export function templateSummary(template: Template): string {
  const lines = template.sampleItems.length;
  const tax = template.taxes.find((t) => t.rate > 0);
  const parts = [
    template.layout.paperSize,
    `${lines} ${lines === 1 ? 'line' : 'lines'}`,
    tax ? `${tax.name} ${tax.rate}%` : 'no tax',
  ];
  return parts.join(' · ');
}
