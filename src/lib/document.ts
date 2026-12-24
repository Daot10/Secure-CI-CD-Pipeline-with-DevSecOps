import { formatDate, formatMoney } from './format';
import { decimalsOfCurrency } from './totals';
import { totalsForReceipt, type Totals } from './totals';
import type { Receipt } from '@/types';

/**
 * A receipt flattened into printable lines.
 *
 * The model is deliberately dumb strings-and-numbers: widths, fonts and paper
 * sizes belong to the view (thermal vs. A4), while the *content* — what a
 * customer reads — is decided here and tested once. No DOM, no Dexie.
 */

export interface DocLine {
  description: string;
  /** Quantity shown only when it is not 1. */
  quantity: number | null;
  note: string;
  /** Line total in minor units, after the line's own discount. */
  amount: number;
  /** Text version of the amount, formatted with the receipt currency. */
  amountText: string;
  discounted: boolean;
}

export interface DocAmount {
  label: string;
  /** Minor units. Negative values render as deductions where relevant. */
  amount: number;
  text: string;
  emphasis: boolean;
}

export interface DocTextBlock {
  label: string;
  text: string;
}

export interface ReceiptDocument {
  title: string;
  business: {
    name: string;
    addressLines: string[];
    contact: string[];
    taxId: string;
  };
  meta: { label: string; value: string }[];
  lines: DocLine[];
  amounts: DocAmount[];
  payments: DocTextBlock[];
  footer: DocTextBlock[];
  totals: Totals;
  /** Currency code, for callers that need to format their own figures. */
  currency: string;
  /** Decimals of the receipt currency (0 for JPY/XOF…). */
  decimals: number;
}

function money(minor: number, receipt: Receipt): string {
  return formatMoney(minor, receipt.currency);
}

function nonEmpty(values: (string | undefined | null)[]): string[] {
  return values.map((v) => (v ?? '').trim()).filter((v) => v !== '');
}

/** Human label for the payment method, with card detail when present. */
export function paymentLabel(receipt: Receipt): string {
  const { method, cardBrand, cardLast4 } = receipt.payment;
  const labels: Record<string, string> = {
    cash: 'Cash',
    card: 'Card',
    mobile: 'Mobile payment',
    transfer: 'Bank transfer',
    other: 'Other',
  };
  const base = labels[method] ?? 'Payment';
  const card =
    method === 'card' && (cardBrand || cardLast4)
      ? [cardBrand, cardLast4 ? `•••• ${cardLast4}` : ''].filter(Boolean).join(' ')
      : '';
  return card ? `${base} — ${card}` : base;
}

/**
 * Flatten a receipt for display.
 *
 * Amounts come from `totalsForReceipt`, so the document can never disagree with
 * the arithmetic — there is one implementation of the maths and this is a view
 * of it.
 */
export function buildReceiptDocument(receipt: Receipt): ReceiptDocument {
  const totals = totalsForReceipt(receipt);

  const lines: DocLine[] = totals.lines.map((line) => ({
    description: line.item.description.trim() || 'Untitled line',
    quantity: line.item.quantity === 1 ? null : line.item.quantity,
    note: line.item.note.trim(),
    amount: line.net,
    amountText: money(line.net, receipt),
    discounted: line.discount !== 0,
  }));

  const amounts: DocAmount[] = [
    {
      label: 'Subtotal',
      amount: totals.itemsSubtotal,
      text: money(totals.itemsSubtotal, receipt),
      emphasis: false,
    },
  ];

  if (totals.lineDiscounts !== 0) {
    amounts.push({
      label: 'Discounts',
      amount: -totals.lineDiscounts,
      text: money(-totals.lineDiscounts, receipt),
      emphasis: false,
    });
  }
  if (totals.orderDiscount !== 0) {
    amounts.push({
      label: 'Order discount',
      amount: -totals.orderDiscount,
      text: money(-totals.orderDiscount, receipt),
      emphasis: false,
    });
  }

  // Inclusive tax is already inside the prices; printing it as an added line
  // would overstate the total, so it is labelled as included instead.
  for (const tax of totals.taxes) {
    amounts.push({
      label:
        totals.taxMode === 'inclusive'
          ? `${tax.name} ${tax.rate}% (included)`
          : `${tax.name} ${tax.rate}%`,
      amount: tax.amount,
      text: money(tax.amount, receipt),
      emphasis: false,
    });
  }

  if (totals.tip !== 0) {
    amounts.push({ label: 'Tip', amount: totals.tip, text: money(totals.tip, receipt), emphasis: false });
  }
  if (totals.shipping !== 0) {
    amounts.push({
      label: 'Shipping',
      amount: totals.shipping,
      text: money(totals.shipping, receipt),
      emphasis: false,
    });
  }

  amounts.push({
    label: 'Total',
    amount: totals.grandTotal,
    text: money(totals.grandTotal, receipt),
    emphasis: true,
  });

  const payments: DocTextBlock[] = [
    { label: paymentLabel(receipt), text: money(totals.amountPaid, receipt) },
  ];
  if (totals.changeDue > 0) {
    payments.push({ label: 'Change', text: money(totals.changeDue, receipt) });
  }
  if (totals.balanceDue > 0) {
    payments.push({ label: 'Balance due', text: money(totals.balanceDue, receipt) });
  }

  const footer: DocTextBlock[] = [];
  const push = (label: string, text: string) => {
    if (text.trim()) footer.push({ label, text: text.trim() });
  };
  push('Note', receipt.extras.footerMessage);
  push('Returns', receipt.extras.returnPolicy);
  push('', receipt.extras.thankYou);

  return {
    title: receipt.layout.showTitle ? receipt.templateName : '',
    business: {
      name: receipt.business.name.trim(),
      addressLines: nonEmpty(receipt.business.addressLines),
      contact: nonEmpty([receipt.business.phone, receipt.business.email, receipt.business.website]),
      taxId: receipt.business.taxId.trim(),
    },
    meta: [
      { label: 'Receipt', value: receipt.meta.receiptNumber },
      { label: 'Date', value: `${formatDate(receipt.meta.date, receipt.dateFormat)} ${receipt.meta.time}`.trim() },
      { label: 'Cashier', value: receipt.meta.cashier.trim() },
      { label: 'Customer', value: receipt.meta.customerName.trim() },
    ].filter((row) => row.value !== ''),
    lines,
    amounts,
    payments,
    footer,
    totals,
    currency: receipt.currency.code,
    decimals: decimalsOfCurrency(receipt.currency.code),
  };
}

/** Plain-text rendering of the document, used for the clipboard and tests. */
export function renderPlainText(doc: ReceiptDocument, width = 40): string {
  const out: string[] = [];
  const center = (text: string) => {
    const pad = Math.max(0, Math.floor((width - text.length) / 2));
    return `${' '.repeat(pad)}${text.slice(0, width)}`;
  };
  const rule = (char: string) => char.repeat(width);
  const row = (left: string, right: string): string => {
    // Long left-hand text wraps onto its own line(s); the amount stays on the
    // last one so the figures still line up in a column.
    if (left.length + right.length + 1 > width) {
      const avail = Math.max(1, width - right.length - 1);
      const chunks: string[] = [];
      for (let i = 0; i < left.length; i += avail) chunks.push(left.slice(i, i + avail));
      const head = chunks.slice(0, -1);
      return [...head, row(chunks[chunks.length - 1], right)].join('\n');
    }
    const gap = Math.max(1, width - left.length - right.length);
    return `${left}${' '.repeat(gap)}${right}`;
  };
  const text = (label: string, value: string) => {
    const prefix = label ? `${label}: ` : '';
    const line = `${prefix}${value}`;
    if (line.length <= width) return line;
    const chunks: string[] = [];
    for (let i = 0; i < line.length; i += width) chunks.push(line.slice(i, i + width));
    return chunks.join('\n');
  };

  if (doc.business.name) out.push(center(doc.business.name));
  for (const line of doc.business.addressLines) out.push(center(line));
  for (const line of doc.business.contact) out.push(center(line));
  if (doc.business.taxId) out.push(center(`Tax ID ${doc.business.taxId}`));

  if (doc.meta.length > 0) {
    out.push(rule('-'));
    for (const row_ of doc.meta) {
      if (row_.label === 'Receipt') out.push(row(row_.label, row_.value));
      else out.push(text(row_.label, row_.value));
    }
  }

  if (doc.lines.length > 0) {
    out.push(rule('-'));
    for (const line of doc.lines) {
      const qty = line.quantity === null ? '' : `${line.quantity} × `;
      out.push(row(`${qty}${line.description}`, line.amountText));
      if (line.note) out.push(text('', `  ${line.note}`));
    }
  }

  out.push(rule('='));
  for (const amount of doc.amounts) out.push(row(amount.label, amount.text));
  if (doc.payments.length > 0) {
    out.push(rule('-'));
    for (const payment of doc.payments) out.push(row(payment.label, payment.text));
  }

  if (doc.footer.length > 0) {
    out.push(rule('-'));
    for (const block of doc.footer) out.push(text(block.label, block.text));
  }

  return out.join('\n');
}
