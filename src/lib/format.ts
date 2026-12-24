import { getCurrency } from './currencies';
import { minorToInputString, roundMinor } from './money';
import type { CurrencyConfig, DateFormat } from '@/types';

export interface FormatOptions {
  code?: string;
  symbolPosition?: 'before' | 'after';
  thousands?: string;
  decimal?: string;
  /** When true the currency symbol/code is omitted. */
  plain?: boolean;
  /** Use the ISO code instead of the symbol. */
  useCode?: boolean;
}

const DEFAULT_CONFIG: Required<Omit<FormatOptions, 'code' | 'plain' | 'useCode'>> = {
  symbolPosition: 'before',
  thousands: ',',
  decimal: '.',
};

export function formatMinor(minor: number, options: FormatOptions = {}): string {
  const code = options.code ?? 'USD';
  const def = getCurrency(code);
  const thousands = options.thousands ?? DEFAULT_CONFIG.thousands;
  const decimal = options.decimal ?? DEFAULT_CONFIG.decimal;
  const symbolPosition = options.symbolPosition ?? DEFAULT_CONFIG.symbolPosition;

  const rounded = roundMinor(minor);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const factor = 10 ** def.decimals;
  const whole = Math.floor(abs / factor);
  const frac = abs % factor;

  const wholeStr = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, thousands || '');
  const fracStr = def.decimals > 0 ? `${decimal}${String(frac).padStart(def.decimals, '0')}` : '';
  const number = `${wholeStr}${fracStr}`;

  if (options.plain) return `${negative ? '-' : ''}${number}`;

  const symbol = options.useCode ? def.code : def.symbol;
  const spaced = symbol.length > 1 ? `${symbol} ` : symbol;
  if (symbolPosition === 'after') {
    return `${negative ? '-' : ''}${number} ${symbol}`;
  }
  return `${negative ? '-' : ''}${spaced}${number}`;
}

export function formatMoney(minor: number, config: CurrencyConfig, opts: { plain?: boolean; useCode?: boolean } = {}): string {
  return formatMinor(minor, {
    code: config.code,
    symbolPosition: config.symbolPosition,
    thousands: config.thousands,
    decimal: config.decimal,
    ...opts,
  });
}

/** Editable decimal string for inputs. */
export function formatAmountInput(minor: number, currencyCode: string): string {
  return minorToInputString(minor, getCurrency(currencyCode).decimals);
}

export function parseDateParts(iso: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!match) {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  }
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function formatDate(iso: string, format: DateFormat = 'DD/MM/YYYY'): string {
  const { y, m, d } = parseDateParts(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (format === 'ISO') return `${y}-${pad(m)}-${pad(d)}`;
  if (format === 'MM/DD/YYYY') return `${pad(m)}/${pad(d)}/${y}`;
  return `${pad(d)}/${pad(m)}/${y}`;
}

export function formatDateTime(iso: string, time: string, format: DateFormat): string {
  return `${formatDate(iso, format)}${time ? ` ${time}` : ''}`;
}

export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function nowTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function formatTimestamp(ts: number, locale = 'en'): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return `${rounded}%`;
}
