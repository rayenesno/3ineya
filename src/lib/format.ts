import type { Lang } from './types';

export function money(n: number, lang: Lang = 'fr'): string {
  const v = (Math.round(n * 1000) / 1000).toLocaleString('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return `${v} ${lang === 'ar' ? 'د.ت' : 'DT'}`;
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
