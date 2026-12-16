export type CurrencyCode =
  | 'PHP'
  | 'USD'
  | 'EUR'
  | 'CNY'
  | 'KRW'
  | 'VND'
  | 'THB'
  | 'SGD'
  | 'MYR'
  | 'IDR'
  | 'GBP'
  | 'AUD'
  | 'CAD';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  region: string;
  defaultRateInPhp: number; // How many PHP equal 1 unit of this currency
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  PHP: {
    code: 'PHP',
    symbol: '₱',
    name: 'Philippine Peso',
    region: 'Philippines (Default)',
    defaultRateInPhp: 1,
    decimals: 0,
  },
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    region: 'United States',
    defaultRateInPhp: 58.5,
    decimals: 2,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    region: 'Europe',
    defaultRateInPhp: 62.4,
    decimals: 2,
  },
  CNY: {
    code: 'CNY',
    symbol: '¥',
    name: 'Chinese Yuan',
    region: 'China',
    defaultRateInPhp: 8.1,
    decimals: 1,
  },
  KRW: {
    code: 'KRW',
    symbol: '₩',
    name: 'South Korean Won',
    region: 'South Korea',
    defaultRateInPhp: 0.042,
    decimals: 0,
  },
  VND: {
    code: 'VND',
    symbol: '₫',
    name: 'Vietnamese Dong',
    region: 'Vietnam',
    defaultRateInPhp: 0.0023,
    decimals: 0,
  },
  THB: {
    code: 'THB',
    symbol: '฿',
    name: 'Thai Baht',
    region: 'Thailand (SE Asia)',
    defaultRateInPhp: 1.7,
    decimals: 0,
  },
  SGD: {
    code: 'SGD',
    symbol: 'S$',
    name: 'Singapore Dollar',
    region: 'Singapore (SE Asia)',
    defaultRateInPhp: 43.8,
    decimals: 2,
  },
  MYR: {
    code: 'MYR',
    symbol: 'RM',
    name: 'Malaysian Ringgit',
    region: 'Malaysia (SE Asia)',
    defaultRateInPhp: 13.2,
    decimals: 2,
  },
  IDR: {
    code: 'IDR',
    symbol: 'Rp',
    name: 'Indonesian Rupiah',
    region: 'Indonesia (SE Asia)',
    defaultRateInPhp: 0.0037,
    decimals: 0,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    region: 'United Kingdom',
    defaultRateInPhp: 74.2,
    decimals: 2,
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'Australian Dollar',
    region: 'Australia',
    defaultRateInPhp: 38.1,
    decimals: 2,
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'Canadian Dollar',
    region: 'Canada',
    defaultRateInPhp: 41.6,
    decimals: 2,
  },
};

export const ALL_CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function getDefaultRatesMap(): Record<CurrencyCode, number> {
  const map = {} as Record<CurrencyCode, number>;
  for (const code of ALL_CURRENCY_CODES) {
    map[code] = CURRENCIES[code].defaultRateInPhp;
  }
  return map;
}

export function convertFromPhp(
  amountPhp: number,
  currencyCode: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>
): number {
  if (currencyCode === 'PHP') return amountPhp;
  const meta = CURRENCIES[currencyCode];
  const rate = customRates?.[currencyCode] || meta.defaultRateInPhp || 1;
  return amountPhp / rate;
}

export function formatCurrency(
  amountPhp: number,
  currencyCode: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>
): string {
  const meta = CURRENCIES[currencyCode] || CURRENCIES.PHP;
  const converted = convertFromPhp(amountPhp, currencyCode, customRates);
  const formatted = converted.toLocaleString(undefined, {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return `${meta.symbol}${formatted}`;
}

export function formatPricePair(
  amountPhp: number,
  currencyCode: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>
): { primary: string; phpSecondary: string | null } {
  const primary = formatCurrency(amountPhp, currencyCode, customRates);
  if (currencyCode === 'PHP') {
    return { primary, phpSecondary: null };
  }
  return {
    primary,
    phpSecondary: `₱${amountPhp.toLocaleString()}`,
  };
}
