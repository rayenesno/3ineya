import type { HistoryEntry, Lang } from './types';
import type { T } from './i18n';

const actionCol = 'Action';
const detailsCol = 'Details';
const dateCol = 'Date';
const timeCol = 'Heure';

function csvCell(v: string): string {
  return `"${v.replace(/"/g, '""')}"`;
}

export function historyToCsv(entries: HistoryEntry[], t: T, lang: Lang): string {
  const header = [dateCol, timeCol, actionCol, detailsCol].map(csvCell).join(',');
  const rows = entries.map((e) => {
    const d = new Date(e.ts);
    const date = d.toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR');
    const time = d.toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return [date, time, csvCell(e.action), csvCell(e.details)].join(',');
  });
  // BOM so Excel opens UTF-8 accents/arabic correctly
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

export function downloadHistoryCsv(entries: HistoryEntry[], t: T, lang: Lang): void {
  const csv = historyToCsv(entries, t, lang);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  a.href = url;
  a.download = `3ineya_Historique_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
