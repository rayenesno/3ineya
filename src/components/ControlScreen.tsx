import { useMemo, useState } from 'react';
import { AlertOctagon, Bell, ChevronDown, ChevronUp, Pencil, Plus, Trash2, Volume2, VolumeX } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, ControlBox, Lang, Movement } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import {
  currentShift,
  dayMovements,
  expectedDrawer,
  fixedDaily,
  lowStockItems,
  realDayCash,
  shiftEmployee,
  totalsFor,
  type AppActions,
} from '@/lib/store';
import { CONTROL_BOXES, controlBoxLabel } from '@/lib/tables';
import { speakReport, stopSpeaking } from '@/lib/whatsapp';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
}

type Light = 'green' | 'orange' | 'red';

interface Report {
  light: Light;
  expected: number;
  counted: number;
  gap: number;
  shift: 'matin' | 'soir';
  employee: string;
  advice: string;
  lowItems: string[];
  lines: { time: string; what: string; cash: string }[];
}

function sameDay(ts: number, ref = new Date()): boolean {
  const d = new Date(ts);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
}

export function ControlScreen({ t, lang, state, actions }: Props) {
  const [open, setOpen] = useState(false);
  const [countedStr, setCountedStr] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Box entry sheet
  const [boxSheet, setBoxSheet] = useState<{ box: ControlBox; editId?: string } | null>(null);
  const [boxAmount, setBoxAmount] = useState('');

  const todayControl = useMemo(() => state.control.filter((c) => sameDay(c.ts)), [state.control]);

  const boxTotals = useMemo(() => {
    const totals = {} as Record<ControlBox, number>;
    for (const b of CONTROL_BOXES) totals[b] = 0;
    for (const c of todayControl) totals[c.box] += c.amount;
    return totals;
  }, [todayControl]);

  const fd = fixedDaily(state.fixedCharges);
  const totals = useMemo(() => totalsFor(state.movements, fd), [state.movements, fd]);
  const calculatedCash = useMemo(() => realDayCash(state.movements), [state.movements]);
  const notedCash = boxTotals.argent;
  const diff = Math.round((calculatedCash - notedCash) * 1000) / 1000;

  const missing = CONTROL_BOXES.filter((b) => todayControl.every((c) => c.box !== b));
  const profitable = totals.net >= 0;

  const submitBoxEntry = () => {
    if (!boxSheet) return;
    const v = parseAmount(boxAmount);
    if (!Number.isFinite(v) || v < 0) return;
    if (boxSheet.editId) actions.updateControlEntry(boxSheet.editId, { amount: v });
    else actions.addControlEntry(boxSheet.box, v);
    setBoxSheet(null);
    setBoxAmount('');
  };

  const runControl = () => {
    const now = Date.now();
    const expected = expectedDrawer(state.movements, now);
    const counted = parseAmount(countedStr);
    if (!Number.isFinite(counted) || counted < 0) return;
    const shift = currentShift();
    const emp = shiftEmployee(state.employees, shift);
    const gap = Math.round((counted - expected) * 1000) / 1000;
    const lowItems = lowStockItems(state.stock).map((i) => i.name);
    let light: Light;
    if (gap === 0 && lowItems.length === 0) light = 'green';
    else if (Math.abs(gap) <= 1) light = 'orange';
    else light = 'red';
    if (lowItems.length > 0 && light === 'green') light = 'orange';

    const advice =
      light === 'green'
        ? t('adviceGreen')
        : light === 'red'
          ? t('adviceRed')
          : Math.abs(gap) > 0
            ? t('adviceOrangeCash')
            : t('adviceOrangeStock');

    const kindLabel: Record<Movement['kind'], string> = {
      sale: t('mSale'),
      purchase: t('mPurchase'),
      advance: t('mAdvance'),
      conso: t('mConso'),
      free: t('mFree'),
      kridi: t('mKridi'),
      repayment: t('mRepayment'),
      fixed: t('tabFixed'),
    };
    const lines = dayMovements(state.movements).map((m) => ({
      time: new Date(m.ts).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      what: `${kindLabel[m.kind]}${m.note ? ` · ${m.note}` : ''}`,
      cash:
        m.kind === 'sale' || m.kind === 'repayment'
          ? `+${money(m.amount, lang)}`
          : m.kind === 'purchase' || m.kind === 'advance'
            ? `−${money(m.amount, lang)}`
            : '0 DT',
    }));

    setReport({ light, expected, counted, gap, shift, employee: emp?.name ?? '', advice, lowItems, lines });
    actions.logAction('control', `t0 · ${light} · écart ${gap}`);
  };

  const speak = () => {
    if (!report) return;
    const g = (s: string) => `${s}.`;
    const lightText =
      report.light === 'green' ? t('lightGreen') : report.light === 'orange' ? t('lightOrange') : t('lightRed');
    const text = [
      g(lightText),
      g(`${t('expectedCash')}: ${money(report.expected, lang)}`),
      g(`${t('countedCash')}: ${money(report.counted, lang)}`),
      g(`${t('gap')}: ${money(report.gap, lang)}`),
      g(`${t('responsible')}: ${report.employee || t('nobody')}`),
      g(report.advice),
    ].join(' ');
    if (speakReport(text, lang)) setSpeaking(true);
  };

  const stop = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  const closeSheet = () => {
    setOpen(false);
    setCountedStr('');
    setReport(null);
    setShowDetails(false);
    stop();
  };

  const lightStyle: Record<Light, { bg: string; text: string }> = {
    green: { bg: 'bg-green', text: 'text-white' },
    orange: { bg: 'bg-orange', text: 'text-white' },
    red: { bg: 'bg-red', text: 'text-white' },
  };

  const entryRows = (box: ControlBox) => todayControl.filter((c) => c.box === box);

  const boxCard = (boxes: ControlBox[], heading?: string) => {
    const rows = boxes.flatMap(entryRows);
    const sum = boxes.reduce((a, b) => a + boxTotals[b], 0);
    return (
      <div key={boxes.join('-')} className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-base font-extrabold text-navy">{heading ?? controlBoxLabel(boxes[0], t)}</h4>
          <span className="rounded-full bg-navy/10 px-3 py-1 text-sm font-extrabold text-navy">
            {money(sum, lang)}
          </span>
        </div>
        {heading && boxes.length > 1 && (
          <div className="mt-1 flex gap-3 text-sm font-bold text-slate-500">
            <span>
              {controlBoxLabel(boxes[0], t)} : <span className="text-navy">{money(boxTotals[boxes[0]], lang)}</span>
            </span>
            <span>
              {controlBoxLabel(boxes[1], t)} : <span className="text-navy">{money(boxTotals[boxes[1]], lang)}</span>
            </span>
          </div>
        )}
        {rows.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2">
                <span className="text-sm font-semibold text-slate-500">
                  {new Date(c.ts).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span className="flex-1 text-end text-base font-extrabold text-navy">{money(c.amount, lang)}</span>
                <button
                  type="button"
                  aria-label={t('edit')}
                  onClick={() => {
                    setBoxAmount(String(c.amount));
                    setBoxSheet({ box: c.box, editId: c.id });
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-navy"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('delete')}
                  onClick={() => actions.deleteControlEntry(c.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => {
            setBoxAmount('');
            setBoxSheet({ box: boxes[0] });
          }}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-navy/25 bg-white text-base font-extrabold text-navy active:bg-slate-50"
        >
          <Plus className="h-5 w-5" />
          {t('addStep')}
        </button>
      </div>
    );
  };

  return (
    <div className="px-4 pt-4">
      <button
        type="button"
        onClick={() => {
          setCountedStr('');
          setReport(null);
          setShowDetails(false);
          setOpen(true);
        }}
        className="flex min-h-[96px] w-full items-center justify-center gap-3 rounded-3xl bg-navy px-4 text-2xl font-extrabold text-white shadow-lg active:scale-[0.98] transition-transform"
      >
        <AlertOctagon className="h-9 w-9 text-orange" />
        {t('controlExpress')}
      </button>

      {/* Les 6 boîtes du contrôle t0 */}
      <h3 className="mt-5 text-lg font-extrabold text-navy">{t('controlBoxTitle')}</h3>
      <div className="mt-2 space-y-3">
        {boxCard(['sortie', 'vitrine'], `${controlBoxLabel('sortie', t)} + ${controlBoxLabel('vitrine', t)}`)}
        {boxCard(['caisseSheet'])}
        {boxCard(['depense'])}
        {boxCard(['impayes'])}
        {boxCard(['offerts'])}
        {boxCard(['argent'])}
      </div>

      {/* Rapport de contrôle — ne bloque jamais si une info manque */}
      <h3 className="mt-5 text-lg font-extrabold text-navy">{t('reportTitle')}</h3>
      <div className="mt-2 space-y-3">
        {missing.length > 0 ? (
          <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-orange">
            {t('missingInfo')} {missing.map((b) => controlBoxLabel(b, t)).join(', ')}
          </div>
        ) : (
          <div className="rounded-2xl bg-green/10 px-4 py-3 text-sm font-bold text-green">{t('nothingMissing')}</div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 p-3 text-center">
            <div className="text-xs font-bold text-slate-500">{t('realCashExpected')}</div>
            <div className="mt-1 text-xl font-extrabold text-navy">{money(calculatedCash, lang)}</div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 text-center">
            <div className="text-xs font-bold text-slate-500">{t('boxArgent')}</div>
            <div className="mt-1 text-xl font-extrabold text-navy">{money(notedCash, lang)}</div>
          </div>
        </div>
        <div className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-slate-100">
          <div className="text-xs font-bold text-slate-500">{t('diffCalculatedNoted')}</div>
          <div
            className={`mt-1 text-2xl font-extrabold ${diff === 0 ? 'text-green' : diff > 0 ? 'text-orange' : 'text-red'}`}
          >
            {money(diff, lang)}
          </div>
        </div>

        {/* Rentabilité du jour : voyant VERT ou ROUGE + conseil */}
        <div
          className={`flex flex-col items-center gap-1 rounded-3xl py-6 text-center ${
            profitable ? 'bg-green text-white' : 'bg-red text-white'
          }`}
        >
          <div className={`h-10 w-10 rounded-full ${profitable ? 'bg-white/40' : 'bg-white/30'} shadow-inner`} />
          <div className="text-xs font-bold uppercase tracking-wide opacity-90">{t('profitableMsg')}</div>
          <div className="text-2xl font-extrabold">{profitable ? t('lightGreen') : t('lightRed')}</div>
          <div className="mt-1 text-base font-bold">
            {t('realDayCash')} : {money(totals.net, lang)}
          </div>
          <p className="mt-1 px-3 text-sm font-semibold leading-snug">
            {profitable ? t('adviceGood') : t('adviceCut')}
          </p>
        </div>
      </div>

      {/* Box entry modal */}
      <Modal
        open={!!boxSheet}
        title={boxSheet ? controlBoxLabel(boxSheet.box, t) : ''}
        onClose={() => setBoxSheet(null)}
      >
        <div className="space-y-4">
          <Field
            label={t('amount')}
            value={boxAmount}
            onChange={setBoxAmount}
            type="number"
            placeholder="0.000"
          />
          <BigButton label={t('save')} variant="green" onClick={submitBoxEntry} />
        </div>
      </Modal>

      <Modal open={open} title={t('controlTitle')} onClose={closeSheet}>
        {!report ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
              {t('drawer')}: {money(expectedDrawer(state.movements, Date.now()), lang)}
            </div>
            <Field label={t('countedCash')} value={countedStr} onChange={setCountedStr} type="number" placeholder="0.000" />
            <BigButton label={t('runControl')} variant="primary" onClick={runControl} />
          </div>
        ) : (
          <div className="space-y-4">
            {/* 1. Big light */}
            <div
              className={`flex flex-col items-center justify-center gap-2 rounded-3xl py-8 text-center ${lightStyle[report.light].bg} ${lightStyle[report.light].text}`}
            >
              <div className="h-16 w-16 rounded-full bg-white/30 shadow-inner" />
              <div className="text-3xl font-extrabold">
                {report.light === 'green'
                  ? t('lightGreen')
                  : report.light === 'orange'
                    ? t('lightOrange')
                    : t('lightRed')}
              </div>
            </div>

            {/* 2. Numbers, shift, employee, advice, voice */}
            <div className="rounded-3xl bg-slate-50 p-4 text-navy">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xs font-bold text-slate-500">{t('expectedCash')}</div>
                  <div className="text-lg font-extrabold">{money(report.expected, lang)}</div>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">{t('countedCash')}</div>
                  <div className="text-lg font-extrabold">{money(report.counted, lang)}</div>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">{t('gap')}</div>
                  <div
                    className={`text-lg font-extrabold ${report.gap === 0 ? 'text-green' : report.gap < 0 ? 'text-red' : 'text-orange'}`}
                  >
                    {money(report.gap, lang)}
                  </div>
                </div>
              </div>
              <div className="mt-3 text-center text-base font-bold text-slate-600">
                {report.shift === 'matin' ? t('slotMatin') : t('slotSoir')} · {t('responsible')}: {report.employee || t('nobody')}
              </div>
              <div className="mt-3 rounded-2xl bg-white p-3 text-center text-base font-bold text-navy">
                💡 {report.advice}
              </div>
              {report.lowItems.length > 0 && (
                <div className="mt-3 rounded-2xl bg-orange/10 p-3 text-center text-base font-bold text-orange">
                  {t('stockAlerts')}: {report.lowItems.join(', ')}
                </div>
              )}
              <div className="mt-3">
                {speaking ? (
                  <BigButton label={t('stopListening')} variant="ghost" onClick={stop} />
                ) : (
                  <BigButton label={t('listenReport')} variant="primary" onClick={speak} />
                )}
              </div>
            </div>

            {/* 3. Collapsible details */}
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="flex min-h-[56px] w-full items-center justify-between rounded-2xl bg-slate-100 px-4 text-base font-extrabold text-navy"
            >
              {showDetails ? t('hideDetails') : t('seeDetails')}
              {showDetails ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </button>
            {showDetails && (
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-navy">
                      <th className="p-2 text-start font-extrabold">{t('colTime')}</th>
                      <th className="p-2 text-start font-extrabold">{t('colWhat')}</th>
                      <th className="p-2 text-end font-extrabold">{t('colCash')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.lines.map((l, idx) => (
                      <tr key={idx} className="border-t border-slate-100">
                        <td className="p-2 font-bold text-slate-500">{l.time}</td>
                        <td className="p-2 font-bold text-navy">{l.what}</td>
                        <td className="p-2 text-end font-extrabold text-navy">{l.cash}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <BigButton label={t('close')} variant="green" onClick={closeSheet} />
          </div>
        )}
      </Modal>
    </div>
  );
}

export function ReminderBanner({
  t,
  lang,
  dismissed,
  onDismiss,
}: {
  t: T;
  lang: Lang;
  dismissed: string[];
  onDismiss: (key: string) => void;
}) {
  const [testOpen, setTestOpen] = useState(false);
  const now = new Date();
  const hh = now.getHours() + now.getMinutes() / 60;

  const active = useMemo(() => {
    if (hh >= 14.5 && hh < 15.5 && !dismissed.includes('midi')) return 'midi';
    if (hh >= 22.5 && !dismissed.includes('soir')) return 'soir';
    return null;
  }, [hh, dismissed]);

  const shown = active ?? (testOpen ? 'midi' : null);
  const message = shown === 'soir' ? t('reminderSoir') : t('reminderMidi');

  return (
    <div className="space-y-2 px-4 pt-4">
      {shown && (
        <div className="flex items-center gap-3 rounded-3xl bg-orange px-4 py-4 text-white shadow-md">
          <Bell className="h-8 w-8 shrink-0" />
          <p className="flex-1 text-base font-extrabold leading-snug">{message}</p>
          <button
            type="button"
            onClick={() => {
              setTestOpen(false);
              if (active) onDismiss(active);
            }}
            className="min-h-[52px] shrink-0 rounded-xl bg-white/20 px-3 text-sm font-extrabold"
          >
            {t('gotIt')}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setTestOpen(true)}
        className="w-full rounded-2xl border-2 border-dashed border-slate-300 bg-white py-3 text-base font-bold text-slate-500"
      >
        {t('testReminder')}
      </button>
    </div>
  );
}
