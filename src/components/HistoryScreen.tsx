import { useState } from 'react';
import { Database, Download } from 'lucide-react';
import { BigButton, Modal } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang } from '@/lib/types';
import { HISTORY_LIMIT } from '@/lib/constants';
import { downloadHistoryCsv } from '@/lib/historyExport';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
}

export function HistoryScreen({ t, lang, state, actions }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const pct = Math.min(100, Math.round((state.history.length / HISTORY_LIMIT) * 100));
  const entries = [...state.history].reverse();

  return (
    <div className="space-y-4 px-4 pt-4">
      <h1 className="text-2xl font-extrabold text-navy">{t('historyTitle')}</h1>
      <p className="text-sm font-semibold text-slate-500">{t('historyDesc')}</p>

      {/* Memory gauge */}
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between text-base font-extrabold text-navy">
          <span className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            {t('memoryGauge')}
          </span>
          <span>
            {state.history.length} / {HISTORY_LIMIT}
          </span>
        </div>
        <div className="mt-2 h-4 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${pct >= 100 ? 'bg-red' : pct >= 80 ? 'bg-orange' : 'bg-green'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <BigButton
        label={t('exportExcelNow')}
        variant="green"
        onClick={() => setConfirmOpen(true)}
      />

      {/* Entries */}
      {entries.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center text-lg font-bold text-slate-400">
          {t('noHistory')}
        </div>
      ) : (
        <ul className="space-y-2">
          {entries.map((e) => (
            <li key={e.id} className="rounded-2xl bg-white px-4 py-3 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-navy">{e.details}</div>
                  <div className="text-sm font-semibold text-slate-500">
                    {new Date(e.ts).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')} ·{' '}
                    {new Date(e.ts).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}{' '}
                    · {e.action}
                  </div>
                </div>
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${
                    e.action === 'sale'
                      ? 'bg-green'
                      : e.action === 'purchase' || e.action === 'advance'
                        ? 'bg-orange'
                        : e.action === 'photoDel'
                          ? 'bg-red'
                          : 'bg-navy'
                  }`}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Confirm modal */}
      <Modal open={confirmOpen} title={t('exportExcelNow')} onClose={() => setConfirmOpen(false)}>
        <div className="space-y-4">
          <p className="text-lg font-bold text-navy">{t('exportConfirm')}</p>
          <div className="grid grid-cols-2 gap-3">
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setConfirmOpen(false)} />
            <BigButton
              label={t('exportExcelNow')}
              variant="green"
              onClick={() => {
                downloadHistoryCsv(state.history, t, lang);
                actions.clearHistory();
                setConfirmOpen(false);
              }}
            />
          </div>
        </div>
      </Modal>

      <span className="hidden">
        <Download />
      </span>
    </div>
  );
}
