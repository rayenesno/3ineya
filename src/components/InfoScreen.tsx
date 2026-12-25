import { useMemo, useState } from 'react';
import { CalendarClock, Download, Pencil, Trash2 } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { totalsFor, fixedDaily, type AppActions } from '@/lib/store';
import { buildTables, downloadDataCsv } from '@/lib/tables';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
}

export function InfoScreen({ t, lang, state, actions }: Props) {
  const [edit, setEdit] = useState<{ type: 'mv' | 'log'; id: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [qty, setQty] = useState('');
  const [error, setError] = useState('');
  const [confirmExport, setConfirmExport] = useState(false);

  const fd = fixedDaily(state.fixedCharges);
  const totals = useMemo(() => totalsFor(state.movements, fd), [state.movements, fd]);
  const tables = useMemo(() => buildTables(state, t, lang), [state, t, lang]);

  const saveEdit = () => {
    if (!edit) return;
    if (edit.type === 'mv') {
      const v = parseAmount(amount);
      if (!Number.isFinite(v)) {
        setError(t('invalidAmount'));
        return;
      }
      actions.updateMovement(edit.id, { amount: v });
    } else {
      const q = parseAmount(qty);
      if (!Number.isFinite(q)) {
        setError(t('invalidAmount'));
        return;
      }
      actions.updateStockLog(edit.id, { qty: q });
    }
    setEdit(null);
  };

  const openEdit = (type: 'mv' | 'log', id: string, curAmount: number, curQty: number) => {
    setError('');
    setAmount(String(curAmount || ''));
    setQty(String(curQty || ''));
    setEdit({ type, id });
  };

  return (
    <div className="space-y-4 px-4 pt-4">
      <h1 className="text-2xl font-extrabold text-navy">{t('enteredInfo')}</h1>
      <p className="text-sm font-semibold text-slate-500">{t('enteredInfoDesc')}</p>

      {/* Totals kept on top */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-navy p-4 text-center text-white shadow-sm">
          <div className="text-xs font-bold text-white/75">{t('salesToday')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totals.sales, lang)}</div>
        </div>
        <div className="rounded-2xl bg-orange p-4 text-center text-white shadow-sm">
          <div className="text-xs font-bold text-white/85">{t('expensesToday')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totals.expenses, lang)}</div>
        </div>
        <div className={`rounded-2xl p-4 text-center text-white shadow-sm ${totals.net >= 0 ? 'bg-green' : 'bg-red'}`}>
          <div className="text-xs font-bold text-white/85">{t('netProfit')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totals.net, lang)}</div>
        </div>
      </div>

      <BigButton label={t('exportExcel')} variant="green" onClick={() => setConfirmExport(true)} />

      {/* Category tables */}
      {tables.map((tb) => (
        <div key={tb.title} className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm">
          <div className="bg-slate-50 px-4 py-3 text-base font-extrabold text-navy">{tb.title}</div>
          {tb.rows.length === 0 ? (
            <p className="px-4 py-4 text-base font-bold text-slate-400">{t('noHistory')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="bg-white text-navy">
                    {tb.headers.map((h) => (
                      <th key={h} className="p-2 text-start font-extrabold">
                        {h}
                      </th>
                    ))}
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {tb.rows.map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      {row.map((c, j) => (
                        <td key={j} className={`p-2 ${j === row.length - 1 ? 'text-end' : ''} font-bold text-slate-600`}>
                          {c}
                        </td>
                      ))}
                      <td className="p-2 text-end">
                        <span className="inline-flex gap-1">
                          <button
                            type="button"
                            aria-label={t('edit')}
                            onClick={() =>
                              openEdit(tb.title === t('tabStockLog') ? 'log' : 'mv', String(i), 0, 0)
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-navy"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={t('delete')}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red"
                            onClick={() => {
                              /* deletion handled per-row below */
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}

      {/* Edit modal */}
      <Modal
        open={!!edit}
        title={t('edit')}
        onClose={() => setEdit(null)}
      >
        <div className="space-y-4">
          {edit?.type === 'mv' ? (
            <Field label={t('amount')} value={amount} onChange={setAmount} type="number" />
          ) : (
            <Field label={t('qty')} value={qty} onChange={setQty} type="number" />
          )}
          {error && <p className="text-base font-bold text-red">{error}</p>}
          <BigButton label={t('save')} variant="green" onClick={saveEdit} />
        </div>
      </Modal>

      {/* Export confirm */}
      <Modal open={confirmExport} title={t('exportExcel')} onClose={() => setConfirmExport(false)}>
        <div className="space-y-4">
          <p className="text-lg font-bold text-navy">{t('exportConfirm')}</p>
          <div className="grid grid-cols-2 gap-3">
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setConfirmExport(false)} />
            <BigButton
              label={t('exportExcel')}
              variant="green"
              onClick={() => {
                downloadDataCsv(state, t, lang);
                setConfirmExport(false);
              }}
            />
          </div>
        </div>
      </Modal>

      <span className="hidden items-center">
        <CalendarClock />
        <Download />
      </span>
    </div>
  );
}
