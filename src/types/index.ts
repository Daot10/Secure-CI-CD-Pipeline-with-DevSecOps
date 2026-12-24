export type ID = string;

export type PaperSize = '58mm' | '80mm' | 'a6' | 'a5' | 'a4' | 'letter';
export type FontSize = 'sm' | 'md' | 'lg';
export type Alignment = 'left' | 'center' | 'right';
export type DividerStyle = 'dashed' | 'solid' | 'none';
export type SymbolPosition = 'before' | 'after';
export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'ISO';
export type ReceiptStatus = 'draft' | 'final' | 'void';
export type PaymentMethod = 'cash' | 'card' | 'mobile' | 'transfer' | 'other';
export type TemplateCategory = 'retail' | 'food' | 'service' | 'generic';
export type TaxMode = 'exclusive' | 'inclusive';
export type DiscountKind = 'none' | 'flat' | 'percent';
export type BarcodeKind = 'none' | 'barcode' | 'qr';
export type HeaderMode = 'logo' | 'text';

export interface BusinessProfile {
  id: ID;
  name: string;
  logoDataUrl: string | null;
  logoId: string | null;
  headerMode: HeaderMode;
  addressLines: string[];
  phone: string;
  email: string;
  website: string;
  taxId: string;
  createdAt: number;
  updatedAt: number;
}

export interface TaxLine {
  id: ID;
  /** Display label, e.g. "VAT", "Sales tax", "GST" */
  name: string;
  /** Rate in percent, e.g. 7.5 */
  rate: number;
}

export interface Payment {
  method: PaymentMethod;
  cardBrand: string;
  cardLast4: string;
  approvalCode: string;
  reference: string;
}

/** Flagship (Exotic Pet Shop) specific data that travels with a line item. */
export interface AnimalDetails {
  commonName: string;
  scientificName: string;
  sex: '' | 'male' | 'female' | 'unsexed';
  birthDate: string;
  morph: string;
  idNumber: string;
}

export interface LineItem {
  id: ID;
  description: string;
  sku?: string;
  quantity: number;
  /** Unit price in minor units of the receipt currency. */
  unitPrice: number;
  discountKind: DiscountKind;
  /** Flat amount in minor units when kind = 'flat'; percent value otherwise. */
  discountValue: number;
  note: string;
  /** Optional section header this item belongs to, e.g. LIVE ANIMALS */
  section: string;
  animal?: AnimalDetails | null;
}

export interface PermitBlock {
  permitNumber: string;
  /** Breeder / source ID */
  sourceId: string;
  origin: '' | 'captive-bred' | 'other';
}

export interface HealthGuaranteeBlock {
  enabled: boolean;
  guaranteeDays: number;
  vetCheckDate: string;
  conditions: string;
}

export interface DepositBlock {
  enabled: boolean;
  depositPaid: number;
  dueDate: string;
}

export interface SignatureBlock {
  enabled: boolean;
  label: string;
}

export interface DepositsAndSignature {
  deposit: DepositBlock;
  signature: SignatureBlock;
}

export interface CustomField {
  id: ID;
  key: string;
  value: string;
}

export interface TemplateLayoutConfig {
  paperSize: PaperSize;
  fontSize: FontSize;
  headerAlign: Alignment;
  divider: DividerStyle;
  accentColor: string | null;
  fadedBottom: boolean;
  showLogo: boolean;
  showTitle: boolean;
  /** Extra flags per-template (e.g. showTable, showSignature). */
  flags: Record<string, boolean>;
}

export interface ReceiptMeta {
  receiptNumber: string;
  /** ISO date string (yyyy-mm-dd) */
  date: string;
  /** HH:mm */
  time: string;
  cashier: string;
  register: string;
  customerName: string;
  customerContact: string;
  tableOrTicket: string;
}

export interface TotalsConfig {
  taxMode: TaxMode;
  taxes: TaxLine[];
  discountKind: DiscountKind;
  discountValue: number;
  tip: number;
  shipping: number;
  amountPaid: number;
}

export interface CurrencyConfig {
  code: string;
  symbolPosition: SymbolPosition;
  thousands: string;
  decimal: string;
}

export interface CodesConfig {
  kind: BarcodeKind;
  /** QR payload (URL or text) */
  qrValue: string;
  /** Value encoded in the barcode, defaults to receipt number */
  barcodeValue: string;
}

export interface ReceiptExtras {
  footerMessage: string;
  returnPolicy: string;
  thankYou: string;
  customFields: CustomField[];
  codes: CodesConfig;
}

export interface AnimalScene {
  enabled: boolean;
  permit: PermitBlock;
  health: HealthGuaranteeBlock;
  liveArrivalPolicy: string;
  careSheetNote: string;
  careGuideUrl: string;
  acknowledgement: string;
  deposit: DepositBlock;
}

export interface Receipt {
  id: ID;
  templateId: string;
  templateName: string;
  category: TemplateCategory;
  status: ReceiptStatus;
  version: number;
  meta: ReceiptMeta;
  lineItems: LineItem[];
  totals: TotalsConfig;
  payment: Payment;
  extras: ReceiptExtras;
  layout: TemplateLayoutConfig;
  currency: CurrencyConfig;
  dateFormat: DateFormat;
  language: string;
  /** Snapshot of the business profile at save time. */
  business: BusinessProfile;
  /** Flagship-only scenes. Undefined for other templates. */
  animal?: AnimalScene;
  /** Snapshot of extras that only some templates render (table, tip, event...). */
  templateDefaults?: Record<string, string>;
  createdAt: number;
  updatedAt: number;
}

export interface Template {
  id: ID;
  name: string;
  category: TemplateCategory;
  description: string;
  builtin: boolean;
  layout: TemplateLayoutConfig;
  /** Business defaults to prefill the editor. */
  businessDefaults: Partial<Pick<BusinessProfile, 'name' | 'addressLines' | 'phone' | 'email' | 'website' | 'logoId' | 'headerMode'>>;
  taxes: TaxLine[];
  footerMessage: string;
  returnPolicy: string;
  thankYou: string;
  sampleItems: LineItem[];
  /** Default tax category labels for catalog entries. */
  taxName: string;
  /** How quoted prices relate to tax. Defaults to `exclusive` when omitted. */
  taxMode?: TaxMode;
  createdAt: number;
  updatedAt: number;
  isDefault?: boolean;
}

export interface CatalogItem {
  id: ID;
  name: string;
  sku: string;
  price: number;
  taxCategory: string;
  species?: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PrinterSettings {
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  scale: number;
}

export interface Settings {
  id: 'app';
  activeProfileId: ID | null;
  profiles: BusinessProfile[];
  defaultCurrency: string;
  defaultPaperSize: PaperSize;
  defaultTaxRate: number;
  receiptPrefix: string;
  nextReceiptNumber: number;
  onboardingComplete: boolean;
  printer: PrinterSettings;
  catalog: CatalogItem[];
  createdAt: number;
  updatedAt: number;
}

export interface AppBackup {
  app: 'ReceiptForge';
  version: number;
  exportedAt: string;
  receipts: Receipt[];
  templates: Template[];
  settings: Settings;
}
