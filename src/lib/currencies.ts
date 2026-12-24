export interface CurrencyDef {
  code: string;
  name: string;
  decimals: number;
  symbol: string;
}

/**
 * A pragmatic ISO 4217 subset covering every currency a small business is
 * likely to use. Zero-decimal currencies are explicitly listed.
 */
export const CURRENCIES: CurrencyDef[] = [
  { code: 'USD', name: 'US Dollar', decimals: 2, symbol: '$' },
  { code: 'EUR', name: 'Euro', decimals: 2, symbol: '€' },
  { code: 'GBP', name: 'British Pound', decimals: 2, symbol: '£' },
  { code: 'CAD', name: 'Canadian Dollar', decimals: 2, symbol: 'CA$' },
  { code: 'AUD', name: 'Australian Dollar', decimals: 2, symbol: 'A$' },
  { code: 'NZD', name: 'New Zealand Dollar', decimals: 2, symbol: 'NZ$' },
  { code: 'CHF', name: 'Swiss Franc', decimals: 2, symbol: 'CHF' },
  { code: 'SEK', name: 'Swedish Krona', decimals: 2, symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', decimals: 2, symbol: 'kr' },
  { code: 'DKK', name: 'Danish Krone', decimals: 2, symbol: 'kr' },
  { code: 'PLN', name: 'Polish Złoty', decimals: 2, symbol: 'zł' },
  { code: 'CZK', name: 'Czech Koruna', decimals: 2, symbol: 'Kč' },
  { code: 'HUF', name: 'Hungarian Forint', decimals: 2, symbol: 'Ft' },
  { code: 'RON', name: 'Romanian Leu', decimals: 2, symbol: 'lei' },
  { code: 'BGN', name: 'Bulgarian Lev', decimals: 2, symbol: 'лв' },
  { code: 'TRY', name: 'Turkish Lira', decimals: 2, symbol: '₺' },
  { code: 'RUB', name: 'Russian Ruble', decimals: 2, symbol: '₽' },
  { code: 'UAH', name: 'Ukrainian Hryvnia', decimals: 2, symbol: '₴' },
  { code: 'ZAR', name: 'South African Rand', decimals: 2, symbol: 'R' },
  { code: 'NGN', name: 'Nigerian Naira', decimals: 2, symbol: '₦' },
  { code: 'GHS', name: 'Ghanaian Cedi', decimals: 2, symbol: 'GH₵' },
  { code: 'KES', name: 'Kenyan Shilling', decimals: 2, symbol: 'KSh' },
  { code: 'TZS', name: 'Tanzanian Shilling', decimals: 2, symbol: 'TSh' },
  { code: 'UGX', name: 'Ugandan Shilling', decimals: 0, symbol: 'USh' },
  { code: 'MAD', name: 'Moroccan Dirham', decimals: 2, symbol: 'DH' },
  { code: 'EGP', name: 'Egyptian Pound', decimals: 2, symbol: 'E£' },
  { code: 'AED', name: 'UAE Dirham', decimals: 2, symbol: 'AED' },
  { code: 'SAR', name: 'Saudi Riyal', decimals: 2, symbol: 'SAR' },
  { code: 'QAR', name: 'Qatari Riyal', decimals: 2, symbol: 'QAR' },
  { code: 'XAF', name: 'Central African CFA Franc', decimals: 0, symbol: 'FCFA' },
  { code: 'XOF', name: 'West African CFA Franc', decimals: 0, symbol: 'CFA' },
  { code: 'XPF', name: 'CFP Franc', decimals: 0, symbol: '₣' },
  { code: 'JPY', name: 'Japanese Yen', decimals: 0, symbol: '¥' },
  { code: 'KRW', name: 'South Korean Won', decimals: 0, symbol: '₩' },
  { code: 'CNY', name: 'Chinese Yuan', decimals: 2, symbol: '¥' },
  { code: 'INR', name: 'Indian Rupee', decimals: 2, symbol: '₹' },
  { code: 'PKR', name: 'Pakistani Rupee', decimals: 2, symbol: '₨' },
  { code: 'BDT', name: 'Bangladeshi Taka', decimals: 2, symbol: '৳' },
  { code: 'IDR', name: 'Indonesian Rupiah', decimals: 0, symbol: 'Rp' },
  { code: 'MYR', name: 'Malaysian Ringgit', decimals: 2, symbol: 'RM' },
  { code: 'SGD', name: 'Singapore Dollar', decimals: 2, symbol: 'S$' },
  { code: 'THB', name: 'Thai Baht', decimals: 2, symbol: '฿' },
  { code: 'VND', name: 'Vietnamese Dong', decimals: 0, symbol: '₫' },
  { code: 'PHP', name: 'Philippine Peso', decimals: 2, symbol: '₱' },
  { code: 'HKD', name: 'Hong Kong Dollar', decimals: 2, symbol: 'HK$' },
  { code: 'TWD', name: 'New Taiwan Dollar', decimals: 2, symbol: 'NT$' },
  { code: 'BRL', name: 'Brazilian Real', decimals: 2, symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', decimals: 2, symbol: 'MX$' },
  { code: 'ARS', name: 'Argentine Peso', decimals: 2, symbol: 'AR$' },
  { code: 'CLP', name: 'Chilean Peso', decimals: 0, symbol: 'CLP$' },
  { code: 'COP', name: 'Colombian Peso', decimals: 2, symbol: 'COL$' },
  { code: 'PEN', name: 'Peruvian Sol', decimals: 2, symbol: 'S/' },
  { code: 'UYU', name: 'Uruguayan Peso', decimals: 2, symbol: '$U' },
  { code: 'ISK', name: 'Icelandic Króna', decimals: 0, symbol: 'kr' },
  { code: 'ILS', name: 'Israeli New Shekel', decimals: 2, symbol: '₪' },
  { code: 'JOD', name: 'Jordanian Dinar', decimals: 3, symbol: 'JD' },
  { code: 'KWD', name: 'Kuwaiti Dinar', decimals: 3, symbol: 'KD' },
  { code: 'BHD', name: 'Bahraini Dinar', decimals: 3, symbol: 'BD' },
  { code: 'TND', name: 'Tunisian Dinar', decimals: 3, symbol: 'DT' },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

export function getCurrency(code: string): CurrencyDef {
  return BY_CODE.get(code.toUpperCase()) ?? CURRENCIES[0];
}

export function currencyDecimals(code: string): number {
  return getCurrency(code).decimals;
}

export function searchCurrencies(query: string): CurrencyDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return CURRENCIES;
  return CURRENCIES.filter(
    (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
  );
}
