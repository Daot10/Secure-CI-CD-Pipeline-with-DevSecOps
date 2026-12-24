import { describe, expect, it } from 'vitest';
import { computeLine, computeOrderDiscount, computeDeposit, computeTotals } from './totals';
import type { LineItem, TaxLine } from '@/types';

const item = (over: Partial<LineItem> = {}): LineItem => ({
  id: over.id ?? Math.random().toString(36).slice(2),
  description: over.description ?? 'Item',
  quantity: over.quantity ?? 1,
  unitPrice: over.unitPrice ?? 1000,
  discountKind: over.discountKind ?? 'none',
  discountValue: over.discountValue ?? 0,
  note: over.note ?? '',
  section: over.section ?? '',
  animal: over.animal ?? null,
});

const tax = (rate: number, name = 'VAT', id = `t${rate}`): TaxLine => ({ id, name, rate });

describe('line computation', () => {
  it('computes gross, discount and net', () => {
    expect(computeLine(item({ quantity: 3, unitPrice: 1999 }))).toMatchObject({ gross: 5997, discount: 0, net: 5997 });
    expect(computeLine(item({ quantity: 1, unitPrice: 1000, discountKind: 'percent', discountValue: 10 }))).toMatchObject({
      discount: 100,
      net: 900,
    });
    expect(computeLine(item({ quantity: 2, unitPrice: 500, discountKind: 'flat', discountValue: 150 }))).toMatchObject({
      gross: 1000,
      discount: 150,
      net: 850,
    });
  });

  it('never discounts below zero', () => {
    expect(computeLine(item({ quantity: 1, unitPrice: 500, discountKind: 'flat', discountValue: 900 })).net).toBe(0);
    expect(computeLine(item({ quantity: 1, unitPrice: 500, discountKind: 'percent', discountValue: 300 })).net).toBe(0);
  });

  it('computes order discounts', () => {
    expect(computeOrderDiscount('percent', 10, 2450)).toBe(245);
    expect(computeOrderDiscount('flat', 500, 2450)).toBe(500);
    expect(computeOrderDiscount('flat', 5000, 2450)).toBe(2450);
    expect(computeOrderDiscount('none', 50, 2450)).toBe(0);
  });
});

describe('totals — tax exclusive', () => {
  it('adds tax on top of the discounted subtotal', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 2, unitPrice: 1250 }), item({ quantity: 1, unitPrice: 500 })],
      taxMode: 'exclusive',
      taxes: [tax(10)],
      discountKind: 'none',
      discountValue: 0,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    expect(totals.subtotal).toBe(3000);
    expect(totals.taxTotal).toBe(300);
    expect(totals.grandTotal).toBe(3300);
    expect(totals.changeDue).toBe(0);
    expect(totals.balanceDue).toBe(3300);
  });

  it('stacks several named taxes', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 10000 })],
      taxMode: 'exclusive',
      taxes: [tax(5, 'State', 'a'), tax(7.5, 'City', 'b')],
      discountKind: 'none',
      discountValue: 0,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    expect(totals.taxes.map((t) => t.amount)).toEqual([500, 750]);
    expect(totals.grandTotal).toBe(11250);
  });

  it('applies order discount before tax', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 10000 })],
      taxMode: 'exclusive',
      taxes: [tax(7)],
      discountKind: 'percent',
      discountValue: 10,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    expect(totals.orderDiscount).toBe(1000);
    expect(totals.taxTotal).toBe(630);
    expect(totals.grandTotal).toBe(9630);
  });

  it('adds tip and shipping after tax', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 2000 })],
      taxMode: 'exclusive',
      taxes: [tax(10)],
      discountKind: 'none',
      discountValue: 0,
      tip: 300,
      shipping: 500,
      amountPaid: 0,
    });
    expect(totals.taxTotal).toBe(200);
    expect(totals.grandTotal).toBe(3000);
  });

  it('computes change and balance', () => {
    const paid = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 2000 })],
      taxMode: 'exclusive',
      taxes: [],
      discountKind: 'none',
      discountValue: 0,
      tip: 0,
      shipping: 0,
      amountPaid: 5000,
    });
    expect(paid.changeDue).toBe(3000);
    expect(paid.balanceDue).toBe(0);
  });
});

describe('totals — tax inclusive', () => {
  it('keeps the total as entered and extracts tax', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 1200 })],
      taxMode: 'inclusive',
      taxes: [tax(20)],
      discountKind: 'none',
      discountValue: 0,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    expect(totals.grandTotal).toBe(1200);
    expect(totals.taxTotal).toBe(200);
    expect(totals.netBeforeTax).toBe(1000);
  });

  it('extracts inclusive tax after a discount', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 15000 })],
      taxMode: 'inclusive',
      taxes: [tax(7.5)],
      discountKind: 'flat',
      discountValue: 1500,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    expect(totals.discountedSubtotal).toBe(13500);
    expect(totals.taxTotal).toBe(942); // 13500 * 7.5 / 107.5 = 941.86
    expect(totals.grandTotal).toBe(13500);
  });

  it('splits inclusive tax across named taxes', () => {
    const totals = computeTotals({
      lineItems: [item({ quantity: 1, unitPrice: 1125 })],
      taxMode: 'inclusive',
      taxes: [tax(5, 'A', 'a'), tax(7.5, 'B', 'b')],
      discountKind: 'none',
      discountValue: 0,
      tip: 0,
      shipping: 0,
      amountPaid: 0,
    });
    const sum = totals.taxes.reduce((acc, t) => acc + t.amount, 0);
    expect(totals.grandTotal).toBe(1125);
    expect(sum).toBe(totals.taxTotal);
  });
});

describe('deposit helper', () => {
  it('clamps the deposit to the grand total', () => {
    expect(computeDeposit(5000, 1500)).toEqual({ deposit: 1500, balance: 3500 });
    expect(computeDeposit(5000, 9000)).toEqual({ deposit: 5000, balance: 0 });
  });
});
