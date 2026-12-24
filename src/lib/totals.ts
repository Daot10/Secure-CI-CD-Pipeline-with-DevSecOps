import { currencyDecimals, getCurrency } from './currencies';
import { clampMinor, multiplyMinor, percentOfMinor, roundMinor, taxFromInclusive } from './money';
import type { DiscountKind, LineItem, Receipt, TaxLine, TaxMode } from '@/types';

export interface LineComputation {
  item: LineItem;
  gross: number;
  discount: number;
  net: number;
}

export interface TaxComputation {
  id: string;
  name: string;
  rate: number;
  amount: number;
}

export interface Totals {
  lines: LineComputation[];
  itemsSubtotal: number;
  lineDiscounts: number;
  subtotal: number;
  orderDiscount: number;
  discountedSubtotal: number;
  taxes: TaxComputation[];
  taxTotal: number;
  netBeforeTax: number;
  tip: number;
  shipping: number;
  grandTotal: number;
  amountPaid: number;
  changeDue: number;
  balanceDue: number;
  taxMode: TaxMode;
}

export interface TotalsInput {
  lineItems: LineItem[];
  taxMode: TaxMode;
  taxes: TaxLine[];
  discountKind: DiscountKind;
  discountValue: number;
  tip: number;
  shipping: number;
  amountPaid: number;
}

export function computeLine(item: LineItem): LineComputation {
  const gross = multiplyMinor(item.unitPrice, item.quantity);
  let discount = 0;
  if (item.discountKind === 'flat') {
    discount = clampMinor(item.discountValue, 0, Math.abs(gross));
  } else if (item.discountKind === 'percent') {
    discount = clampMinor(percentOfMinor(Math.abs(gross), item.discountValue), 0, Math.abs(gross));
  }
  return { item, gross, discount, net: gross - discount };
}

export function computeOrderDiscount(kind: DiscountKind, value: number, base: number): number {
  if (kind === 'flat') return clampMinor(value, 0, Math.max(base, 0));
  if (kind === 'percent') return clampMinor(percentOfMinor(base, value), 0, Math.max(base, 0));
  return 0;
}

export function computeTotals(input: TotalsInput): Totals {
  const lines = input.lineItems.map(computeLine);
  const visible = lines.filter((l) => l.gross !== 0 || l.discount !== 0 || l.item.description.trim() !== '');
  const itemsSubtotal = lines.reduce((acc, l) => acc + l.gross, 0);
  const lineDiscounts = lines.reduce((acc, l) => acc + l.discount, 0);
  const subtotal = itemsSubtotal - lineDiscounts;
  const orderDiscount = computeOrderDiscount(input.discountKind, input.discountValue, subtotal);
  const discountedSubtotal = subtotal - orderDiscount;

  const taxMode: TaxMode = input.taxMode;
  const activeTaxes = input.taxes.filter((t) => t.rate > 0);

  let taxes: TaxComputation[] = [];
  let taxTotal = 0;
  let netBeforeTax = discountedSubtotal;

  if (taxMode === 'exclusive') {
    taxes = activeTaxes.map((t) => ({
      id: t.id,
      name: t.name,
      rate: t.rate,
      amount: percentOfMinor(discountedSubtotal, t.rate),
    }));
    taxTotal = taxes.reduce((acc, t) => acc + t.amount, 0);
  } else if (taxMode === 'inclusive') {
    const combinedRate = activeTaxes.reduce((acc, t) => acc + t.rate, 0);
    // Inclusive prices: the tax inside the amount is the receipt's tax portion.
    const totalIncluded = taxFromInclusive(discountedSubtotal, combinedRate);
    taxes = activeTaxes.map((t) => ({
      id: t.id,
      name: t.name,
      rate: t.rate,
      amount: combinedRate > 0 ? roundMinor((totalIncluded * t.rate) / combinedRate) : 0,
    }));
    taxTotal = taxes.reduce((acc, t) => acc + t.amount, 0);
    netBeforeTax = discountedSubtotal - taxTotal;
  }

  const tip = Math.max(0, roundMinor(input.tip));
  const shipping = Math.max(0, roundMinor(input.shipping));
  const grandTotal =
    taxMode === 'inclusive'
      ? discountedSubtotal + tip + shipping
      : discountedSubtotal + taxTotal + tip + shipping;

  const amountPaid = Math.max(0, roundMinor(input.amountPaid));
  const changeDue = Math.max(0, amountPaid - grandTotal);
  const balanceDue = Math.max(0, grandTotal - amountPaid);

  return {
    lines: visible,
    itemsSubtotal,
    lineDiscounts,
    subtotal,
    orderDiscount,
    discountedSubtotal,
    taxes,
    taxTotal,
    netBeforeTax,
    tip,
    shipping,
    grandTotal,
    amountPaid,
    changeDue,
    balanceDue,
    taxMode,
  };
}

export function totalsForReceipt(receipt: Receipt): Totals {
  return computeTotals({
    lineItems: receipt.lineItems,
    taxMode: receipt.totals.taxMode,
    taxes: receipt.totals.taxes,
    discountKind: receipt.totals.discountKind,
    discountValue: receipt.totals.discountValue,
    tip: receipt.totals.tip,
    shipping: receipt.totals.shipping,
    amountPaid: receipt.totals.amountPaid,
  });
}

/** Deposit / balance helpers for the flagship layaway flow. */
export function computeDeposit(grandTotal: number, depositPaid: number): { deposit: number; balance: number } {
  const deposit = clampMinor(depositPaid, 0, Math.max(grandTotal, 0));
  return { deposit, balance: Math.max(0, grandTotal - deposit) };
}

export function currencyOf(receipt: Pick<Receipt, 'currency'>): string {
  return receipt.currency?.code ?? 'USD';
}

export function decimalsOfCurrency(code: string): number {
  return currencyDecimals(code);
}

export function symbolOf(code: string): string {
  return getCurrency(code).symbol;
}
