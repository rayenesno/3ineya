import type { AppState, ControlBox, Lang, Movement } from './types';
import type { T } from './i18n';

export interface DataTable {
  title: string;
  headers: string[];
  rows: string[][];
}

const KIND_LABEL: Record<Movement['kind'], string> = {
  sale: 'Vente',
  purchase: 'Achat',
  advance: 'Avance',
  free: 'Offert',
  kridi: 'Crédit',
  repayment: 'Remboursement',
  fixed: 'Charge fixe',
  conso: 'Conso',
};

function fdate(ts: number, lang: Lang): string {
  return new Date(ts).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR');
}

export function buildTables(state: AppState, t: T, lang: Lang): DataTable[] {
  const empById = Object.fromEntries(state.employees.map((e) => [e.id, e]));

  const sales = state.movements
    .filter((m) => m.kind === 'sale')
    .map((m) => [m.note || t('mSale'), m.itemQty ? String(m.itemQty) : '1', fdate(m.ts, lang)]);

  const purchases = state.movements
    .filter((m) => m.kind === 'purchase' || m.kind === 'fixed')
    .map((m) => [m.note || KIND_LABEL[m.kind], m.amount.toFixed(3), fdate(m.ts, lang), m.note.includes('scan') ? 'Scan' : '']);

  const frees = state.movements
    .filter((m) => m.kind === 'free')
    .map((m) => [
      m.itemId ? m.itemId : m.note || '—',
      m.employeeId ? empById[m.employeeId]?.name ?? 'Patron' : 'Patron',
      fdate(m.ts, lang),
    ]);

  const fixed = state.movements
    .filter((m) => m.kind === 'fixed')
    .map((m) => [m.note, m.amount.toFixed(3), fdate(m.ts, lang)]);

  const stock = state.stockLog.map((l) => [
    l.item,
    String(l.qty),
    fdate(l.ts, lang),
    l.status === 'in' ? 'En stock' : l.status === 'out' ? 'Sortie' : 'Pas encore reçu',
  ]);

  return [
    { title: t('tabSales'), headers: [t('description'), t('qtyLabel'), 'Date'], rows: sales },
    {
      title: t('tabPurchases'),
      headers: [t('description'), t('priceLabel'), 'Date', 'Fournisseur'],
      rows: purchases,
    },
    { title: t('mFree'), headers: [t('stockItem'), t('chooseEmployee'), 'Date'], rows: frees },
    {
      title: t('tabFixed'),
      headers: [t('description'), t('priceLabel'), 'Date'],
      rows: fixed,
    },
    {
      title: t('tabStockLog'),
      headers: [t('itemName'), t('qtyLabel'), 'Date', 'Statut'],
      rows: stock,
    },
  ];
}

export function tablesToCsv(tables: DataTable[]): string {
  const out: string[] = [];
  for (const tb of tables) {
    out.push(csvLine([tb.title]));
    out.push(csvLine(tb.headers));
    for (const r of tb.rows) out.push(csvLine(r));
    out.push('');
  }
  return '\uFEFF' + out.join('\r\n');
}

function csvLine(cells: string[]): string {
  return cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
}

export function downloadDataCsv(state: AppState, t: T, lang: Lang): void {
  const csv = tablesToCsv(buildTables(state, t, lang));
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  a.href = url;
  a.download = `3ineya_Donnees_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const CONTROL_BOXES: ControlBox[] = [
  'sortie',
  'vitrine',
  'caisseSheet',
  'depense',
  'impayes',
  'offerts',
  'argent',
];

export function controlBoxLabel(box: ControlBox, t: T): string {
  switch (box) {
    case 'sortie':
      return t('boxSortie');
    case 'vitrine':
      return t('boxVitrine');
    case 'caisseSheet':
      return t('boxCaisseSheet');
    case 'depense':
      return t('boxDepense');
    case 'impayes':
      return t('boxImpayes');
    case 'offerts':
      return t('boxOfferts');
    case 'argent':
      return t('boxArgent');
  }
}
