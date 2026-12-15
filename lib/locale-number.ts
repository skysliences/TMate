export const currencyPresets = [
  'CNY',
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CAD',
  'AUD',
];

const currencyCodes = new Set([
  ...currencyPresets,
  ...(Intl.supportedValuesOf?.('currency') ?? []),
]);

type CurrencyDigits = Pick<
  Intl.NumberFormatOptions,
  'minimumFractionDigits' | 'maximumFractionDigits'
>;

export function formatCurrency(
  value: number | null | undefined,
  currency: string,
  locale: string,
  digits: CurrencyDigits = {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
): string {
  if (value == null || !Number.isFinite(value)) return '—';

  const code = currency.toUpperCase();
  const knownCurrency = currencyCodes.has(code);
  const formatter = new Intl.NumberFormat(locale, {
    ...digits,
    style: 'currency',
    currency: knownCurrency ? code : 'EUR',
  });
  if (knownCurrency) return formatter.format(value);

  // Preserve legacy or custom labels while borrowing the locale's currency placement.
  return formatter
    .formatToParts(value)
    .map((part) => (part.type === 'currency' ? currency : part.value))
    .join('');
}

function percentFormatter(
  locale: string,
  digits: number,
  signDisplay: Intl.NumberFormatOptions['signDisplay'],
) {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay,
  });
}

export function formatPercent(
  points: number | null | undefined,
  locale: string,
  digits = 0,
  signDisplay: Intl.NumberFormatOptions['signDisplay'] = 'auto',
): string {
  if (points == null || !Number.isFinite(points)) return '—';
  return percentFormatter(locale, digits, signDisplay).format(points / 100);
}

export function formatPercentParts(points: number, locale: string) {
  return percentFormatter(locale, 0, 'auto').formatToParts(points / 100);
}
