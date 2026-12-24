import { describe, expect, it } from 'vitest';
import { buildReceiptDocument, paymentLabel, renderPlainText } from './document';
import { createSettings } from './defaults';
import { startReceiptFromTemplate } from './draft';
import { getTemplate } from './templates';
import type { Receipt } from '@/types';

const coffee = getTemplate('coffee-bar')!;
const bistro = getTemplate('bistro')!;

function receiptFrom(template = coffee, over: Partial<Receipt> = {}): Receipt {
  const { receipt } = startReceiptFromTemplate({
    template,
    settings: createSettings({ receiptPrefix: 'TEST', nextReceiptNumber: 7 }),
  });
  return { ...receipt, ...over };
}

describe('buildReceiptDocument', () => {
  it('carries the receipt number and formatted total', () => {
    const doc = buildReceiptDocument(receiptFrom());
    expect(doc.meta.find((m) => m.label === 'Receipt')?.value).toBe('TEST-000007');
    const total = doc.amounts.find((a) => a.label === 'Total')!;
    expect(total.emphasis).toBe(true);
    expect(total.amount).toBe(doc.totals.grandTotal);
    // 380 + 420 + 350 = 1150 at 8% exclusive tax.
    expect(total.text).toBe('$12.42');
  });

  it('omits quantity when a line is a single unit and keeps notes', () => {
    const doc = buildReceiptDocument(receiptFrom());
    expect(doc.lines.every((line) => line.quantity === null)).toBe(true);

    const receipt = receiptFrom();
    receipt.lineItems[0] = { ...receipt.lineItems[0], quantity: 2, note: 'Oat milk' };
    const withQty = buildReceiptDocument(receipt);
    expect(withQty.lines[0].quantity).toBe(2);
    expect(withQty.lines[0].note).toBe('Oat milk');
  });

  it('labels inclusive tax as included rather than adding it on top', () => {
    const { receipt } = startReceiptFromTemplate({
      template: { ...bistro, taxMode: 'inclusive' },
      settings: createSettings(),
    });
    const doc = buildReceiptDocument(receipt);
    const tax = doc.amounts.find((a) => a.label.includes('%'))!;
    expect(tax.label).toBe('VAT 20% (included)');
    // Inclusive: tax is a portion of the total, never added to it.
    expect(doc.totals.grandTotal).toBe(doc.totals.discountedSubtotal);
  });

  it('never reports a total that disagrees with its own amount rows', () => {
    const doc = buildReceiptDocument(receiptFrom());
    const total = doc.amounts.find((a) => a.label === 'Total')!.amount;
    const tax = doc.totals.taxTotal;
    expect(doc.totals.discountedSubtotal + tax).toBe(total);
  });

  it('shows change and balance due from what was paid', () => {
    const under = receiptFrom();
    under.totals.amountPaid = 0;
    const owing = buildReceiptDocument(under);
    expect(owing.payments.map((p) => p.label)).toContain('Balance due');
    expect(owing.payments.map((p) => p.label)).not.toContain('Change');

    const over = receiptFrom();
    over.totals.amountPaid = 100000;
    const change = buildReceiptDocument(over);
    // $1000.00 paid against a $12.42 total.
    expect(change.payments.find((p) => p.label === 'Change')?.text).toBe('$987.58');
  });

  it('lists a card payment with its masked number', () => {
    const receipt = receiptFrom();
    receipt.payment = { ...receipt.payment, method: 'card', cardBrand: 'Visa', cardLast4: '4242' };
    const doc = buildReceiptDocument(receipt);
    expect(doc.payments[0].label).toBe('Card — Visa •••• 4242');
    expect(paymentLabel(receipt)).toBe('Card — Visa •••• 4242');
  });

  it('drops empty business and footer fields instead of printing blank rows', () => {
    const receipt = receiptFrom({ ...coffee, footerMessage: '', returnPolicy: '', thankYou: '' });
    receipt.business = { ...receipt.business, name: '', phone: '', email: '', website: '' };
    const doc = buildReceiptDocument(receipt);
    expect(doc.business.name).toBe('');
    expect(doc.business.contact).toEqual([]);
    expect(doc.footer).toEqual([]);
  });

  it('formats figures in the receipt currency, including 0-decimal currencies', () => {
    const yen = receiptFrom(coffee, { currency: { ...receiptFrom().currency, code: 'JPY' } });
    const doc = buildReceiptDocument(yen);
    expect(doc.decimals).toBe(0);
    expect(doc.amounts.find((a) => a.label === 'Total')!.text).not.toContain('.');
  });

  it('hides the title when the layout says so', () => {
    const receipt = receiptFrom();
    receipt.layout = { ...receipt.layout, showTitle: false };
    expect(buildReceiptDocument(receipt).title).toBe('');
    expect(buildReceiptDocument(receiptFrom()).title).toBe('Corner Coffee');
  });
});

describe('renderPlainText', () => {
  it('keeps every line within the requested width', () => {
    const receipt = receiptFrom();
    receipt.lineItems[0] = {
      ...receipt.lineItems[0],
      description: 'An extremely long product description that will not fit',
    };
    const text = renderPlainText(buildReceiptDocument(receipt), 40);
    for (const line of text.split('\n')) expect(line.length).toBeLessThanOrEqual(40);
  });

  it('includes business name, total and footer text', () => {
    const text = renderPlainText(buildReceiptDocument(receiptFrom()));
    expect(text).toContain('Roastery Coffee Bar');
    expect(text).toContain('Total');
    expect(text).toContain('See you tomorrow!');
  });
});
