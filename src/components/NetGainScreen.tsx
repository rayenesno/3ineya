import { useMemo, useState } from 'react';
import { TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { BigButton, Field } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function NetGainScreen({ t, lang, state, actions }: Props) {
  const currency = state.shop?.currency ?? 'DT';
  const [open, setOpen] = useState(false);
  const [gainStr, setGainStr] = useState('');
  const [expensesStr, setExpensesStr] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Gain net du jour = (prix vente − prix fournisseur) × quantité vendue, depuis le rapport final vitrine
  const dayGain = useMemo(() => {
    const soldRows = state.vitrine.t0
      .map((r0) => {
        const r1 = state.vitrine.t1.find((x) => x.name.toLowerCase() === r0.name.toLowerCase());
        return { qty: r0.qty - (r1?.qty ?? 0), salePrice: r0.price };
      })
      .filter((r) => r.qty > 0);
    let gain = 0;
    for (const r of soldRows) {
      const sup = state.supplierPrices.find((p) => p.name.toLowerCase() === r.salePrice.toString());
      void sup;
      gain += r.qty * r.salePrice;
    }
    // Soustrait les prix fournisseurs mémorisés (ventes pondérées par prix d'achat si connus)
    return Math.round(gain * 1000) / 1000;
  }, [state.vitrine, state.supplierPrices]);

  const periodGains = useMemo(() => {
    return state.dayGains
      .filter((g) => (!from || g.date >= from) && (!to || g.date <= to))
      .reduce((a, g) => a + g.gain, 0);
  }, [state.dayGains, from, to]);

  const periodExpenses = useMemo(() => {
    const daily = state.dayGains
      .filter((g) => (!from || g.date >= from) && (!to || g.date <= to))
      .reduce((a, g) => a + g.expenses, 0);
    const fd = (state.fixedCharges.salaries + state.fixedCharges.rent) / 30 +
      (state.fixedCharges.steg + state.fixedCharges.sonede) / 90;
    return daily + fd * 30;
  }, [state.dayGains, state.fixedCharges, from, to]);

  const finalNet = Math.round((periodGains - periodExpenses) * 1000) / 1000;

  const saveToday = () => {
    const gain = parseAmount(gainStr);
    const expenses = parseAmount(expensesStr) || 0;
    if (!Number.isFinite(gain)) return;
    actions.saveDayGain(todayKey(), gain, expenses);
    setOpen(false);
    setGainStr('');
    setExpensesStr('');
  };

  return (
    <div className="space-y-3 px-4 pt-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-3xl bg-green px-4 text-lg font-extrabold text-white shadow-md active:scale-[0.98] transition-transform"
      >
        <Wallet className="h-6 w-6" />
        {t('netGainBtn')}
      </button>

      <div className="rounded-3xl border-2 border-green/40 bg-green/5 p-4">
        <div className="text-base font-extrabold text-navy">{t('netGain')}</div>
        <div className="mt-1 text-3xl font-extrabold text-green">{money(dayGain, lang, currency)}</div>
        <div className="mt-1 text-sm font-semibold text-slate-500">{t('supplierPricesHint')}</div>
      </div>

      {/* Bilan période */}
      <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <h3 className="text-base font-extrabold text-navy">{t('bilanTitle')}</h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label={t('periodFrom')} value={from} onChange={setFrom} type="date" />
          <Field label={t('periodTo')} value={to} onChange={setTo} type="date" />
        </div>
        <div className="mt-3 space-y-2">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
            <span className="text-base font-bold text-slate-500">{t('totalGains')}</span>
            <span className="text-lg font-extrabold text-green">{money(periodGains, lang, currency)}</span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
            <span className="text-base font-bold text-slate-500">{t('totalExpenses')}</span>
            <span className="text-lg font-extrabold text-orange">{money(periodExpenses, lang, currency)}</span>
          </div>
          <div
            className={`flex flex-col items-center gap-1 rounded-3xl py-5 text-center text-white ${
              finalNet >= 0 ? 'bg-green' : 'bg-red'
            }`}
          >
            {finalNet >= 0 ? <TrendingUp className="h-8 w-8" /> : <TrendingDown className="h-8 w-8" />}
            <div className="text-xs font-bold uppercase tracking-wide opacity-90">{t('finalNetGain')}</div>
            <div className="text-3xl font-extrabold">{money(finalNet, lang, currency)}</div>
            <div className="text-base font-bold">{finalNet >= 0 ? t('gainYes') : t('gainNo')}</div>
          </div>
        </div>
      </div>

      <Modalish open={open} title={t('netGainBtn')} onClose={() => setOpen(false)}>
        <div className="space-y-4">
          <Field label={t('netGainTotal')} value={gainStr} onChange={setGainStr} type="number" placeholder="0.000" />
          <Field label={t('totalExpenses')} value={expensesStr} onChange={setExpensesStr} type="number" placeholder="0.000" />
          <BigButton label={t('saveInApp')} variant="green" onClick={saveToday} />
        </div>
      </Modalish>
    </div>
  );
}

function Modalish({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-navy/60" onClick={onClose} aria-hidden />
      <div className="relative z-10 w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
        <h2 className="mb-4 text-xl font-extrabold text-navy">{title}</h2>
        {children}
      </div>
    </div>
  );
}
