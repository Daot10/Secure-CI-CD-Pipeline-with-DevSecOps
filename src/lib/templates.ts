import { createLineItem, DEFAULT_LAYOUT } from './defaults';
import { uid } from './id';
import type {
  LineItem,
  Template,
  TemplateCategory,
  TemplateLayoutConfig,
  TaxLine,
} from '@/types';

/**
 * Built-in template gallery.
 *
 * Every template is original: fictional business names, neutral wording and
 * no branding that could be confused with a real company. Prices are stored in
 * minor units of the receipt currency (see `src/lib/money.ts`).
 *
 * Template ids are stable — receipts store `templateId` and the DB is keyed by
 * it, so never rename an existing id.
 */

const BUILTIN_TIME = Date.UTC(2026, 0, 1);

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'retail', label: 'Retail' },
  { id: 'food', label: 'Food & drink' },
  { id: 'service', label: 'Service' },
  { id: 'generic', label: 'Generic' },
];

function item(
  section: string,
  description: string,
  unitPrice: number,
  quantity = 1,
  extra: Partial<LineItem> = {},
): LineItem {
  return createLineItem({ section, description, unitPrice, quantity, ...extra });
}

function tax(name: string, rate: number): TaxLine {
  return { id: uid('tax'), name, rate };
}

function layout(over: Partial<TemplateLayoutConfig> = {}): TemplateLayoutConfig {
  return { ...DEFAULT_LAYOUT, ...over, flags: { ...(over.flags ?? {}) } };
}

interface TemplateSeed {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  layout?: Partial<TemplateLayoutConfig>;
  businessDefaults: Template['businessDefaults'];
  taxes: TaxLine[];
  taxName: string;
  footerMessage: string;
  returnPolicy: string;
  thankYou: string;
  sampleItems: LineItem[];
  isDefault?: boolean;
  taxMode?: Template['taxMode'];
}

const SEEDS: TemplateSeed[] = [
  {
    id: 'corner-market',
    name: 'Corner Market',
    category: 'retail',
    description: 'Neighbourhood grocery slip with produce sections and a loyalty footer.',
    isDefault: true,
    layout: layout({ paperSize: '80mm', flags: { showTaxId: true } }),
    businessDefaults: {
      name: 'Corner Market',
      addressLines: ['12 Alder Street', 'Springfield'],
      phone: '+1 555 0100',
      email: 'hello@cornermarket.example',
      website: 'cornermarket.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('Sales tax', 7.5)],
    taxName: 'Sales tax',
    footerMessage: 'Prices include deposit where applicable.',
    returnPolicy: 'Unopened goods may be returned within 14 days with this receipt.',
    thankYou: 'Thank you for shopping local!',
    sampleItems: [
      item('GROCERY', 'Sourdough loaf', 450),
      item('GROCERY', 'Whole milk 1 L', 189, 2),
      item('PRODUCE', 'Bananas (kg)', 249, 1.2),
    ],
  },
  {
    id: 'hardware-depot',
    name: 'Hardware Depot',
    category: 'retail',
    description: 'Trade counter receipt with SKUs, section headers and a warranty line.',
    layout: layout({ paperSize: '80mm', flags: { showSku: true, showSectionHeaders: true } }),
    businessDefaults: {
      name: 'Northfield Hardware',
      addressLines: ['48 Foundry Road', 'Northfield'],
      phone: '+1 555 0142',
      email: 'counter@northfieldhw.example',
      website: 'northfieldhw.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('VAT', 20)],
    taxName: 'VAT',
    footerMessage: 'Goods remain the property of Northfield Hardware until paid in full.',
    returnPolicy: 'Unused items in original packaging can be exchanged within 30 days.',
    thankYou: 'Thanks for your business.',
    sampleItems: [
      item('HAND TOOLS', 'Claw hammer 16 oz', 1850, 1, { sku: 'HT-1042' }),
      item('FIXINGS', 'Wood screws 4×40 (100)', 640, 2, { sku: 'FX-2210' }),
      item('CONSUMABLES', 'Masking tape 50 mm', 320, 1, { sku: 'CN-0087' }),
    ],
  },
  {
    id: 'pharmacy',
    name: 'Corner Pharmacy',
    category: 'retail',
    description: 'Quiet pharmacy receipt with health notice and patient reference field.',
    layout: layout({ fontSize: 'sm', divider: 'solid', flags: { showCustomer: true } }),
    businessDefaults: {
      name: 'Elmwood Pharmacy',
      addressLines: ['7 Elmwood Parade', 'Elmwood'],
      phone: '+1 555 0177',
      email: 'care@elmwoodrx.example',
      website: 'elmwoodrx.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('Sales tax', 0)],
    taxName: 'Sales tax',
    footerMessage: 'Keep all medicines out of the reach of children.',
    returnPolicy: 'Medicines cannot be returned once dispensed, except by law.',
    thankYou: 'Take care of yourself.',
    sampleItems: [
      item('', 'Paracetamol 500 mg (16)', 420),
      item('', 'Vitamin D3 caps (60)', 1150),
    ],
  },
  {
    id: 'coffee-bar',
    name: 'Corner Coffee',
    category: 'food',
    description: 'Café ticket with table number, barista and a tip line.',
    layout: layout({ fontSize: 'md', flags: { showTable: true, showTip: true, showCashier: true } }),
    businessDefaults: {
      name: 'Roastery Coffee Bar',
      addressLines: ['3 Mill Lane', 'Harbourview'],
      phone: '+1 555 0119',
      email: 'hi@roasterycoffee.example',
      website: 'roasterycoffee.example',
      logoId: 'minimal',
      headerMode: 'logo',
    },
    taxes: [tax('Sales tax', 8)],
    taxName: 'Sales tax',
    footerMessage: 'Oat milk and seasonal syrups available on request.',
    returnPolicy: 'Drinks are remade free of charge if not to your taste.',
    thankYou: 'See you tomorrow!',
    sampleItems: [
      item('DRINKS', 'Flat white', 380),
      item('DRINKS', 'Iced filter', 420),
      item('BAKERY', 'Almond croissant', 350),
    ],
  },
  {
    id: 'bistro',
    name: 'Neighbourhood Bistro',
    category: 'food',
    description: 'Dinner receipt with course sections, covers and gratuity suggestion.',
    layout: layout({ paperSize: 'a6', flags: { showTable: true, showTip: true, showSignature: true } }),
    businessDefaults: {
      name: 'The Copper Pot',
      addressLines: ['19 Lantern Street', 'Old Town'],
      phone: '+1 555 0155',
      email: 'bookings@copperpot.example',
      website: 'copperpot.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('VAT', 20)],
    // UK-style menu prices already include VAT; the total must not add it again.
    taxMode: 'inclusive',
    taxName: 'VAT',
    footerMessage: 'Gratuity is shared equally across the kitchen and floor team.',
    returnPolicy: 'Please tell your server straight away if anything is not right.',
    thankYou: 'Thank you for dining with us.',
    sampleItems: [
      item('STARTERS', 'Charred leek soup', 780),
      item('MAINS', 'Braised mushroom pappardelle', 2150),
      item('MAINS', 'Pan-fried sea bass', 2450),
      item('DRINKS', 'House sparkle (glass)', 690, 2),
    ],
  },
  {
    id: 'food-truck',
    name: 'Street Food Truck',
    category: 'food',
    description: 'Compact queue-friendly ticket with order number and allergen note.',
    layout: layout({ paperSize: '58mm', fontSize: 'sm', flags: { showRegister: true } }),
    businessDefaults: {
      name: 'Big Skillet',
      addressLines: ['Market Square (Fridays)'],
      phone: '+1 555 0188',
      email: '',
      website: 'bigskillet.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('Sales tax', 5)],
    taxName: 'Sales tax',
    footerMessage: 'Allergen information available at the hatch.',
    returnPolicy: 'Freshly made to order — no returns.',
    thankYou: 'Enjoy!',
    sampleItems: [
      item('', 'Grilled cheese', 750),
      item('', 'Loaded fries', 600),
      item('', 'Lemonade', 350),
    ],
  },
  {
    id: 'salon',
    name: 'Hair & Beauty Salon',
    category: 'service',
    description: 'Appointment receipt with stylist, service list and rebooking note.',
    layout: layout({ paperSize: '80mm', flags: { showCashier: true, showTip: true } }),
    businessDefaults: {
      name: 'Fern Salon',
      addressLines: ['22 Willow Court', 'Riverside'],
      phone: '+1 555 0133',
      email: 'reception@fernsalon.example',
      website: 'fernsalon.example',
      logoId: 'minimal',
      headerMode: 'logo',
    },
    taxes: [tax('Sales tax', 10)],
    taxName: 'Sales tax',
    footerMessage: 'Rebook within 6 weeks to keep your preferred slot.',
    returnPolicy: 'Cancellations under 24 h are charged at 50%.',
    thankYou: 'Thank you — see you next time!',
    sampleItems: [
      item('SERVICES', 'Cut & finish', 4200),
      item('SERVICES', 'Gloss treatment', 2500),
      item('PRODUCTS', 'Repair serum 50 ml', 1800),
    ],
  },
  {
    id: 'auto-repair',
    name: 'Auto Repair',
    category: 'service',
    description: 'Workshop invoice with vehicle reference, labour and parts split.',
    layout: layout({ paperSize: 'a5', flags: { showCustomer: true, showSku: true } }),
    businessDefaults: {
      name: 'Rowan Auto Works',
      addressLines: ['Unit 4, Depot Estate', 'Kingsway'],
      phone: '+1 555 0166',
      email: 'service@rowanautoworks.example',
      website: 'rowanautoworks.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('VAT', 20)],
    taxName: 'VAT',
    footerMessage: 'Parts warranty 12 months; labour warranty 3 months.',
    returnPolicy: 'Warranty claims require this invoice and the service sheet.',
    thankYou: 'Thanks for trusting us with your vehicle.',
    sampleItems: [
      item('LABOUR', 'Brake inspection (1 h)', 6500, 1, { sku: 'LB-01' }),
      item('PARTS', 'Front brake pads', 8900, 1, { sku: 'BP-4471' }),
      item('PARTS', 'Brake fluid 1 L', 1250, 1, { sku: 'BF-0012' }),
    ],
  },
  {
    id: 'consulting',
    name: 'Consulting Invoice',
    category: 'service',
    description: 'Hourly consulting invoice with client block and payment terms.',
    layout: layout({ paperSize: 'a4', headerAlign: 'left', flags: { showCustomer: true, showTaxId: true } }),
    businessDefaults: {
      name: 'Larkspur Consulting',
      addressLines: ['Suite 210, 8 Harbour House', 'Metro City'],
      phone: '+1 555 0199',
      email: 'invoices@larkspur.example',
      website: 'larkspur.example',
      logoId: 'minimal',
      headerMode: 'text',
    },
    taxes: [tax('VAT', 20)],
    taxName: 'VAT',
    footerMessage: 'Payment by bank transfer within 14 days of the invoice date.',
    returnPolicy: 'Scope changes are quoted before any additional work starts.',
    thankYou: 'Thank you for your continued partnership.',
    sampleItems: [
      item('', 'Discovery workshop (hours)', 12000, 6),
      item('', 'Systems review (hours)', 12000, 4),
      item('', 'Written recommendations', 45000, 1),
    ],
  },
  {
    id: 'pet-shop',
    name: 'Exotic Pet Shop',
    category: 'retail',
    description: 'Flagship livestock receipt with permit, health guarantee and care terms.',
    layout: layout({
      paperSize: '80mm',
      fontSize: 'sm',
      flags: { showSku: true, showSectionHeaders: true, showSignature: true, showCodes: true },
    }),
    businessDefaults: {
      name: 'Pet Corner Exotics',
      addressLines: ['101 Terrarium Way', 'Greenfield'],
      phone: '+1 555 0121',
      email: 'care@petcorner.example',
      website: 'petcorner.example',
      logoId: 'minimal',
      headerMode: 'logo',
    },
    taxes: [tax('Sales tax', 7)],
    taxName: 'Sales tax',
    footerMessage: 'This sale is accompanied by a signed care sheet.',
    returnPolicy:
      'Livestock is not returnable. Live arrival claims must be reported within 2 h of collection with photos — see care sheet.',
    thankYou: 'Thank you, and welcome to the hobby!',
    sampleItems: [
      item('LIVE ANIMALS', 'Crested gecko (juvenile)', 8900, 1, { sku: 'CG-J05' }),
      item('HABITAT', 'Arboreal terrarium 45×45×60', 12500, 1, { sku: 'TR-4560' }),
      item('SUPPLIES', 'Crested gecko diet 250 g', 1650, 1, { sku: 'GD-0250' }),
    ],
  },
  {
    id: 'blank',
    name: 'Blank Receipt',
    category: 'generic',
    description: 'Minimal, unstyled slate — start from zero and add your own lines.',
    layout: layout({ paperSize: '80mm', flags: {} }),
    businessDefaults: { name: '', addressLines: [], phone: '', email: '', website: '', logoId: 'minimal', headerMode: 'text' },
    taxes: [],
    taxName: 'Tax',
    footerMessage: '',
    returnPolicy: '',
    thankYou: '',
    sampleItems: [],
  },
];

export const BUILTIN_TEMPLATES: Template[] = SEEDS.map((seed) => ({
  id: seed.id,
  name: seed.name,
  category: seed.category,
  description: seed.description,
  builtin: true,
  layout: layout(seed.layout),
  businessDefaults: { ...seed.businessDefaults },
  taxes: seed.taxes.map((t) => ({ ...t })),
  taxMode: seed.taxMode,
  footerMessage: seed.footerMessage,
  returnPolicy: seed.returnPolicy,
  thankYou: seed.thankYou,
  sampleItems: seed.sampleItems.map((i) => ({ ...i })),
  taxName: seed.taxName,
  createdAt: BUILTIN_TIME,
  updatedAt: BUILTIN_TIME,
  isDefault: seed.isDefault ?? false,
}));

export const DEFAULT_TEMPLATE_ID = 'corner-market';

/** Deep copy so callers can never mutate the shared built-in library. */
function cloneTemplate(t: Template): Template {
  return {
    ...t,
    taxMode: t.taxMode,
    layout: { ...t.layout, flags: { ...t.layout.flags } },
    businessDefaults: { ...t.businessDefaults, addressLines: [...(t.businessDefaults.addressLines ?? [])] },
    taxes: t.taxes.map((x) => ({ ...x })),
    sampleItems: t.sampleItems.map((i) => ({
      ...i,
      animal: i.animal ? { ...i.animal } : i.animal,
    })),
  };
}

/** All templates in a category, in gallery order. */
export function templatesByCategory(
  category: TemplateCategory,
  list: readonly Template[] = BUILTIN_TEMPLATES,
): Template[] {
  return list.filter((t) => t.category === category).map(cloneTemplate);
}

/** Look a template up by id; returns undefined for unknown ids. */
export function getTemplate(
  id: string,
  list: readonly Template[] = BUILTIN_TEMPLATES,
): Template | undefined {
  const found = list.find((t) => t.id === id);
  return found ? cloneTemplate(found) : undefined;
}

/**
 * Look a template up by id, falling back to the default template so callers
 * never have to handle a missing template (e.g. a custom template was deleted).
 */
export function getTemplateOrDefault(
  id: string,
  list: readonly Template[] = BUILTIN_TEMPLATES,
): Template {
  return (
    getTemplate(id, list) ??
    getTemplate(DEFAULT_TEMPLATE_ID, list) ??
    cloneTemplate(BUILTIN_TEMPLATES[0])
  );
}

/** Template ids grouped by category — handy for tab rendering. */
export function templatesGrouped(
  list: readonly Template[] = BUILTIN_TEMPLATES,
): Record<TemplateCategory, Template[]> {
  return {
    retail: templatesByCategory('retail', list),
    food: templatesByCategory('food', list),
    service: templatesByCategory('service', list),
    generic: templatesByCategory('generic', list),
  };
}
