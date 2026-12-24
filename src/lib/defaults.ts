import { getCurrency } from './currencies';
import { nowTime, todayIso } from './format';
import { uid } from './id';
import type {
  AnimalScene,
  BusinessProfile,
  CurrencyConfig,
  LineItem,
  Payment,
  Receipt,
  ReceiptExtras,
  ReceiptMeta,
  Settings,
  Template,
  TemplateLayoutConfig,
  TotalsConfig,
} from '@/types';

export const RECEIPT_VERSION = 1;

export function createBusinessProfile(over: Partial<BusinessProfile> = {}): BusinessProfile {
  const now = Date.now();
  return {
    id: over.id ?? uid('biz'),
    name: over.name ?? '',
    logoDataUrl: over.logoDataUrl ?? null,
    logoId: over.logoId ?? 'minimal',
    headerMode: over.headerMode ?? 'logo',
    addressLines: over.addressLines ?? [],
    phone: over.phone ?? '',
    email: over.email ?? '',
    website: over.website ?? '',
    taxId: over.taxId ?? '',
    createdAt: over.createdAt ?? now,
    updatedAt: over.updatedAt ?? now,
  };
}

export const DEFAULT_LAYOUT: TemplateLayoutConfig = {
  paperSize: '80mm',
  fontSize: 'md',
  headerAlign: 'center',
  divider: 'dashed',
  accentColor: null,
  fadedBottom: true,
  showLogo: true,
  showTitle: true,
  flags: {},
};

export function createCurrencyConfig(code = 'USD'): CurrencyConfig {
  const def = getCurrency(code);
  return {
    code: def.code,
    symbolPosition: 'before',
    thousands: ',',
    decimal: '.',
  };
}

export function createSettings(over: Partial<Settings> = {}): Settings {
  const now = Date.now();
  const base: Settings = {
    id: 'app',
    activeProfileId: null,
    profiles: [],
    defaultCurrency: 'USD',
    defaultPaperSize: '80mm',
    defaultTaxRate: 0,
    receiptPrefix: 'RF',
    nextReceiptNumber: 1,
    onboardingComplete: false,
    printer: { marginTop: 0, marginRight: 0, marginBottom: 2, marginLeft: 0, scale: 100 },
    catalog: [],
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...base,
    ...over,
    id: 'app',
    catalog: over.catalog ?? base.catalog,
    profiles: over.profiles ?? base.profiles,
    printer: over.printer ?? base.printer,
  };
}

export function formatReceiptNumber(prefix: string, next: number): string {
  const clean = (prefix || 'RF').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return `${clean}-${String(Math.max(1, Math.floor(next))).padStart(6, '0')}`;
}

export function createLineItem(over: Partial<LineItem> = {}): LineItem {
  return {
    id: over.id ?? uid('item'),
    description: over.description ?? '',
    sku: over.sku ?? '',
    quantity: over.quantity ?? 1,
    unitPrice: over.unitPrice ?? 0,
    discountKind: over.discountKind ?? 'none',
    discountValue: over.discountValue ?? 0,
    note: over.note ?? '',
    section: over.section ?? '',
    animal: over.animal ?? null,
  };
}

export function createPayment(over: Partial<Payment> = {}): Payment {
  return {
    method: over.method ?? 'card',
    cardBrand: over.cardBrand ?? '',
    cardLast4: over.cardLast4 ?? '',
    approvalCode: over.approvalCode ?? '',
    reference: over.reference ?? '',
  };
}

export function createMeta(over: Partial<ReceiptMeta> = {}): ReceiptMeta {
  return {
    receiptNumber: over.receiptNumber ?? '',
    date: over.date ?? todayIso(),
    time: over.time ?? nowTime(),
    cashier: over.cashier ?? '',
    register: over.register ?? '',
    customerName: over.customerName ?? '',
    customerContact: over.customerContact ?? '',
    tableOrTicket: over.tableOrTicket ?? '',
  };
}

export function createTotals(over: Partial<TotalsConfig> = {}): TotalsConfig {
  return {
    taxMode: over.taxMode ?? 'exclusive',
    taxes: over.taxes ?? [],
    discountKind: over.discountKind ?? 'none',
    discountValue: over.discountValue ?? 0,
    tip: over.tip ?? 0,
    shipping: over.shipping ?? 0,
    amountPaid: over.amountPaid ?? 0,
  };
}

export function createExtras(over: Partial<ReceiptExtras> = {}): ReceiptExtras {
  return {
    footerMessage: over.footerMessage ?? '',
    returnPolicy: over.returnPolicy ?? '',
    thankYou: over.thankYou ?? '',
    customFields: over.customFields ?? [],
    codes: {
      kind: over.codes?.kind ?? 'none',
      qrValue: over.codes?.qrValue ?? '',
      barcodeValue: over.codes?.barcodeValue ?? '',
    },
  };
}

export function createAnimalScene(over: Partial<AnimalScene> = {}): AnimalScene {
  return {
    enabled: over.enabled ?? true,
    permit: {
      permitNumber: over.permit?.permitNumber ?? 'EXO-2026-0142',
      sourceId: over.permit?.sourceId ?? 'SRC-77821',
      origin: over.permit?.origin ?? 'captive-bred',
    },
    health: {
      enabled: over.health?.enabled ?? true,
      guaranteeDays: over.health?.guaranteeDays ?? 14,
      vetCheckDate: over.health?.vetCheckDate ?? todayIso(),
      conditions:
        over.health?.conditions ??
        'Live arrival guarantee valid only if the animal is examined by a licensed exotics veterinarian within 48 h. Time-stamped photo of enclosure required for claims.',
    },
    liveArrivalPolicy:
      over.liveArrivalPolicy ??
      'Livestock is not returnable. Live arrival claims must be reported within 2 h of collection with photos \u2014 see care sheet.',
    careSheetNote:
      over.careSheetNote ?? 'The signed care sheet is part of this sale and lists temperature, humidity and feeding schedules.',
    careGuideUrl: over.careGuideUrl ?? 'https://petcorner.example/care',
    acknowledgement:
      over.acknowledgement ??
      'Buyer confirms that care requirements were explained and accepts the live arrival and health terms above.',
    deposit: {
      enabled: over.deposit?.enabled ?? false,
      depositPaid: over.deposit?.depositPaid ?? 0,
      dueDate: over.deposit?.dueDate ?? '',
    },
  };
}

export interface BuildReceiptInput {
  number: string;
  business: BusinessProfile;
  currency?: string;
  taxRate?: number;
  taxName?: string;
  layout?: TemplateLayoutConfig;
}

/**
 * A ready-to-edit receipt. Used for the welcome sample and by the store when a
 * user starts a receipt from a template.
 */
export function buildReceiptFromTemplate(template: Template, input: BuildReceiptInput): Receipt {
  const now = Date.now();
  const code = input.currency ?? 'USD';
  const taxes =
    template.taxes.length > 0
      ? template.taxes.map((t) => ({ ...t, id: uid('tax') }))
      : input.taxRate && input.taxRate > 0
        ? [{ id: uid('tax'), name: input.taxName ?? 'Sales tax', rate: input.taxRate }]
        : [];

  const receipt: Receipt = {
    id: uid('rcpt'),
    templateId: template.id,
    templateName: template.name,
    category: template.category,
    status: 'final',
    version: RECEIPT_VERSION,
    meta: createMeta({ receiptNumber: input.number }),
    lineItems: template.sampleItems.map((item) => createLineItem({ ...item, id: uid('item') })),
    totals: createTotals({ taxes }),
    payment: createPayment(),
    extras: createExtras({
      footerMessage: template.footerMessage,
      returnPolicy: template.returnPolicy,
      thankYou: template.thankYou,
    }),
    layout: { ...DEFAULT_LAYOUT, ...input.layout, flags: { ...(input.layout?.flags ?? {}) } },
    currency: createCurrencyConfig(code),
    dateFormat: 'DD/MM/YYYY',
    language: 'en',
    business: { ...input.business },
    templateDefaults: {},
    createdAt: now,
    updatedAt: now,
  };

  if (template.id === 'pet-shop') receipt.animal = createAnimalScene();
  return receipt;
}
