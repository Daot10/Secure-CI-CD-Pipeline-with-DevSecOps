/**
 * Money utilities.
 *
 * All monetary values are stored as **integer minor units** (cents, centimes,
 * satang…) to avoid floating point drift. Currencies with 0 decimals such as
 * JPY / XAF / XOF simply have `decimals = 0`, so minor units equal whole units.
 */

/** Round half away from zero, so 2.5 -> 3 and -2.5 -> -3. */
export function roundHalfAwayFromZero(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value >= 0 ? Math.round(value + Number.EPSILON) : -Math.round(-value + Number.EPSILON);
}

/** Same as `Math.round` for positives but ties go up for negatives too. */
export function roundMinor(value: number): number {
  return roundHalfAwayFromZero(value);
}

/** Multiply a minor-unit amount by a decimal quantity (e.g. 2.5 kg). */
export function multiplyMinor(amount: number, quantity: number): number {
  return roundMinor(amount * quantity);
}

/** Apply a percentage rate (e.g. 7.5) to a minor-unit amount. */
export function percentOfMinor(amount: number, ratePercent: number): number {
  return roundMinor((amount * ratePercent) / 100);
}

/**
 * Portion of a tax-inclusive amount that is tax.
 * `gross = net * (1 + rate/100)` so `tax = gross * rate / (100 + rate)`.
 */
export function taxFromInclusive(grossMinor: number, ratePercent: number): number {
  if (ratePercent === 0) return 0;
  return roundMinor((grossMinor * ratePercent) / (100 + ratePercent));
}

export function clampMinor(value: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(roundMinor(value), min), max);
}

export function sumMinor(values: number[]): number {
  return values.reduce((acc, v) => acc + (Number.isFinite(v) ? roundMinor(v) : 0), 0);
}

/** Parse a user-entered decimal string ("12.345", "1 234,56") into minor units. */
export function parseToMinor(input: string, decimals: number): number {
  if (!input) return 0;
  const cleaned = input
    .trim()
    .replace(/[\s'\u00a0\u202f]/g, '')
    .replace(/,/g, '.')
    .replace(/[^0-9.\-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const parts = unsigned.split('.');
  const whole = parts.shift() ?? '0';
  const fracRaw = parts.join('');
  const padded = decimals > 0 ? (fracRaw + '0'.repeat(decimals)).slice(0, decimals) : '';
  const value = Number(`${whole || '0'}.${padded || '0'}`);
  if (!Number.isFinite(value)) return 0;
  return roundMinor((negative ? -value : value) * 10 ** decimals);
}

/** Format minor units as a plain editable decimal string, e.g. 1234 -> "12.34". */
export function minorToInputString(minor: number, decimals: number): string {
  if (decimals <= 0) return String(roundMinor(minor));
  const factor = 10 ** decimals;
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(roundMinor(minor));
  const whole = Math.floor(abs / factor);
  const frac = String(abs % factor).padStart(decimals, '0');
  return `${sign}${whole}.${frac}`;
}
