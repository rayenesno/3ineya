import type { Currency, Lang } from './types';

const CUR: Record<Currency, { fr: string; ar: string; en: string }> = {
  DT: { fr: 'DT', ar: 'د.ت', en: 'DT' },
  EUR: { fr: '€', ar: '€', en: '€' },
  USD: { fr: '$', ar: '$', en: '$' },
  MAD: { fr: 'MAD', ar: 'د.م', en: 'MAD' },
  DZD: { fr: 'DZD', ar: 'د.ج', en: 'DZD' },
};

export function currencyLabel(c: Currency, lang: Lang): string {
  return CUR[c][lang] ?? c;
}

export function money(n: number, lang: Lang = 'fr', currency: Currency = 'DT'): string {
  const v = (Math.round(n * 1000) / 1000).toLocaleString('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return `${v} ${currencyLabel(currency, lang)}`;
}

export function fmtRemaining(ms: number, lang: Lang): string {
  const hours = Math.max(0, Math.floor(ms / 3600000));
  const d = Math.floor(hours / 24);
  const h = hours % 24;
  return lang === 'ar' ? `${d} ي ${h} س` : `${d} j ${h} h`;
}

export function parseAmount(s: string): number {
  const v = parseFloat(s.replace(',', '.').replace(/\s/g, ''));
  return Number.isFinite(v) ? v : NaN;
}
