import { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  Bell,
  Camera,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Keyboard,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, ControlBox, Lang, Movement } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import {
  currentShift,
  dayMovements,
  expectedDrawer,
  lowStockItems,
  shiftEmployee,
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

interface BoxSheet {
  box: ControlBox;
  editId?: string;
  photo?: string;
}

function sameDay(ts: number, ref = new Date()): boolean {
  const d = new Date(ts);
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate();
}

// Boxes entered as product lines (Product / Qty / Unit price)
const LINE_BOXES: ControlBox[] = ['sortie', 'vitrine', 'caisseSheet', 'impayes', 'offerts'];
// Boxes entered as direct amounts (DT + optional label)
const AMOUNT_BOXES: ControlBox[] = ['depense', 'argent'];

export function ControlScreen({ t, lang, state, actions }: Props) {
  const [blockOpen, setBlockOpen] = useState(false);
  const [countedStr, setCountedStr] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Box entry sheet
  const [boxSheet, setBoxSheet] = useState<BoxSheet | null>(null);
  const [mode, setMode] = useState<'choice' | 'photo' | 'manual'>('choice');
  const [boxAmount, setBoxAmount] = useState('');
  const [boxLabel, setBoxLabel] = useState('');
  const [boxItem, setBoxItem] = useState('');
  const [boxQty, setBoxQty] = useState('1');
  const [boxPrice, setBoxPrice] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const todayControl = useMemo(() => state.control.filter((c) => sameDay(c.ts)), [state.control]);

  const boxTotals = useMemo(() => {
    const totals = {} as Record<ControlBox, number>;
    for (const b of CONTROL_BOXES) totals[b] = 0;
    for (const c of todayControl) totals[c.box] += c.amount;
    return totals;
  }, [todayControl]);

  // ---- Rapport de contrôle : formule corrigée ----
  // Stock utilisé = sortie en œuvre − vitrine
  const stockUsed = Math.max(0, boxTotals.sortie - boxTotals.vitrine);
  // À trouver réellement dans la caisse :
  // (Feuille de caisse ou Stock utilisé) − (Dépense + Impayés + Offerts)
  const expectedReal =
    (boxTotals.caisseSheet > 0 ? boxTotals.caisseSheet : stockUsed) -
    (boxTotals.depense + boxTotals.impayes + boxTotals.offerts);
  // Différence = argent réel noté en caisse − attendu
  const notedCash = boxTotals.argent;
  const diff = Math.round((notedCash - expectedReal) * 1000) / 1000;
  const hasAnyEntry = todayControl.length > 0;
  const missing = CONTROL_BOXES.filter((b) => todayControl.every((c) => c.box !== b));
  // Voyant : ROUGE obligatoire si argent manquant (diff < -1)
  const cashMissing = hasAnyEntry && notedCash > 0 && diff < -1;
  const profitable = hasAnyEntry && !cashMissing && diff >= -1;

  const openBoxSheet = (box: ControlBox, editId?: string, entryPhoto?: string) => {
    setBoxSheet({ box, editId, photo: entryPhoto });
    setMode('choice');
    setBoxAmount('');
    setBoxLabel('');
    setBoxItem('');
    setBoxQty('1');
    setBoxPrice('');
    setPendingPhoto(entryPhoto ?? null);
  };

  const submitBoxEntry = () => {
    if (!boxSheet) return;
    const v = parseAmount(boxAmount);
    if (!Number.isFinite(v) || v < 0) return;
    if (boxSheet.editId) {
      actions.updateControlEntry(boxSheet.editId, { amount: v, label: boxLabel.trim() || undefined });
    } else {
      actions.addControlEntry(boxSheet.box, v, pendingPhoto ?? undefined, boxLabel.trim() || undefined);
    }
    setBoxSheet(null);
  };

  const submitLineEntry = () => {
    if (!boxSheet) return;
    const q = parseAmount(boxQty) || 0;
    const p = parseAmount(boxPrice) || 0;
    const total = Math.round(q * p * 1000) / 1000;
    if (total <= 0 && boxSheet.box !== 'offerts') return;
    if (boxSheet.editId) {
      actions.updateControlEntry(boxSheet.editId, {
        amount: total,
        label: boxItem.trim(),
        qty: q,
      });
    } else {
      actions.addControlEntry(boxSheet.box, total, pendingPhoto ?? undefined, boxItem.trim() || undefined, q);
    }
    setBoxSheet(null);
  };

  const pickPhoto = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const url: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read error'));
      reader.readAsDataURL(file);
    });
    setPendingPhoto(url);
    if (mode === 'choice') setMode('photo');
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
    setCountedStr('');
    setReport(null);
    setShowDetails(false);
    stop();
    setBlockOpen(false);
  };

  const lightStyle: Record<Light, { bg: string; text: string }> = {
    green: { bg: 'bg-green', text: 'text-white' },
    orange: { bg: 'bg-orange', text: 'text-white' },
    red: { bg: 'bg-red', text: 'text-white' },
  };

  const entryRows = (box: ControlBox) => todayControl.filter((c) => c.box === box);

  const isAmountBox = (box: ControlBox) => AMOUNT_BOXES.includes(box);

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
          <div className="mt-1 flex flex-wrap gap-3 text-sm font-bold text-slate-500">
            {boxes.map((b) => (
              <span key={b}>
                {controlBoxLabel(b, t)} : <span className="text-navy">{money(boxTotals[b], lang)}</span>
              </span>
            ))}
          </div>
        )}
        {rows.length > 0 && (
          <ul className="mt-2 space-y-1.5">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2">
                <span className="min-w-0 truncate text-sm font-semibold text-slate-500">
                  {c.label
                    ? `${c.label}${c.qty ? ` ×${c.qty}` : ''} · `
                    : ''}
                  {new Date(c.ts).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span className="shrink-0 text-base font-extrabold text-navy">{money(c.amount, lang)}</span>
                <button
                  type="button"
                  aria-label={t('edit')}
                  onClick={() => openBoxSheet(c.box, c.id, c.photo)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-navy"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('delete')}
                  onClick={() => actions.deleteControlEntry(c.id)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => openBoxSheet(boxes[0])}
          className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-navy/25 bg-white text-base font-extrabold text-navy active:bg-slate-50"
        >
          <Plus className="h-5 w-5" />
          {t('addEntry')}
        </button>
      </div>
    );
  };

  const boxForm = () => {
    if (!boxSheet) return null;
    const box = boxSheet.box;
    const isAmount = isAmountBox(box);
    const lineTotal = Math.round((parseAmount(boxQty) || 0) * (parseAmount(boxPrice) || 0) * 1000) / 1000;

    return (
      <Modal
        open={!!boxSheet}
        title={controlBoxLabel(box, t)}
        onClose={() => setBoxSheet(null)}
      >
        {mode === 'choice' && !boxSheet.editId && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-2xl bg-navy px-4 text-lg font-extrabold text-white active:bg-navy/85"
            >
              <Camera className="h-7 w-7" />
              {t('takePhotoChoice')}
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-2xl border-2 border-navy/25 bg-white px-4 text-lg font-extrabold text-navy active:bg-slate-50"
            >
              <Keyboard className="h-7 w-7" />
              {t('manualEntry')}
            </button>
          </div>
        )}

        {mode === 'photo' && (
          <div className="space-y-4">
            {pendingPhoto ? (
              <div className="space-y-3 text-center">
                <img src={pendingPhoto} alt="" className="mx-auto h-40 w-40 rounded-2xl object-cover" />
                <p className="text-sm font-bold text-slate-500">{t('photoSaved')}</p>
              </div>
            ) : (
              <p className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-base font-bold text-orange">
                {t('takePhotoChoice')}
              </p>
            )}
            {isAmount ? (
              <div className="space-y-3">
                <Field label={t('amount')} value={boxAmount} onChange={setBoxAmount} type="number" placeholder="0.000" />
                <Field label={t('optionalLabel')} value={boxLabel} onChange={setBoxLabel} />
              </div>
            ) : (
              <div className="space-y-3">
                <Field label={t('productArticle')} value={boxItem} onChange={setBoxItem} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('qty')} value={boxQty} onChange={setBoxQty} type="number" />
                  <Field label={t('unitPrice')} value={boxPrice} onChange={setBoxPrice} type="number" />
                </div>
                <div className="rounded-2xl bg-navy/5 px-4 py-3 text-center text-lg font-extrabold text-navy">
                  {t('totalAuto')} : {money(lineTotal, lang)}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <BigButton label={t('cancel')} variant="ghost" onClick={() => setBoxSheet(null)} />
              {isAmount ? (
                <BigButton label={t('save')} variant="green" onClick={submitBoxEntry} />
              ) : (
                <BigButton label={t('save')} variant="green" onClick={submitLineEntry} />
              )}
            </div>
          </div>
        )}

        {mode === 'manual' && (
          <div className="space-y-4">
            {isAmount ? (
              <div className="space-y-3">
                <Field label={t('amount')} value={boxAmount} onChange={setBoxAmount} type="number" placeholder="0.000" />
                <Field label={t('optionalLabel')} value={boxLabel} onChange={setBoxLabel} />
              </div>
            ) : (
              <div className="space-y-3">
                <Field label={t('productArticle')} value={boxItem} onChange={setBoxItem} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('qty')} value={boxQty} onChange={setBoxQty} type="number" />
                  <Field label={t('unitPrice')} value={boxPrice} onChange={setBoxPrice} type="number" />
                </div>
                <div className="rounded-2xl bg-navy/5 px-4 py-3 text-center text-lg font-extrabold text-navy">
                  {t('totalAuto')} : {money(lineTotal, lang)}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <BigButton label={t('cancel')} variant="ghost" onClick={() => setBoxSheet(null)} />
              {isAmount ? (
                <BigButton label={t('save')} variant="green" onClick={submitBoxEntry} />
              ) : (
                <BigButton label={t('save')} variant="green" onClick={submitLineEntry} />
              )}
            </div>
          </div>
        )}

        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void pickPhoto(e.target.files);
            e.target.value = '';
          }}
        />
      </Modal>
    );
  };

  return (
    <div className="px-4 pt-4">
      {/* Bloc dédié, repliable */}
      <button
        type="button"
        onClick={() => setBlockOpen((v) => !v)}
        className="flex min-h-[96px] w-full items-center justify-between gap-3 rounded-3xl bg-navy px-5 text-2xl font-extrabold text-white shadow-lg active:scale-[0.98] transition-transform"
      >
        <span className="flex items-center gap-3">
          <AlertOctagon className="h-9 w-9 text-orange" />
          {t('controlExpress')}
        </span>
        {blockOpen ? <ChevronUp className="h-8 w-8" /> : <ChevronDown className="h-8 w-8" />}
      </button>

      {blockOpen && (
        <div className="mt-3 space-y-3 rounded-3xl bg-slate-100/70 p-3">
          <h3 className="px-2 text-lg font-extrabold text-navy">{t('controlBoxTitle')}</h3>
          {boxCard(['sortie', 'vitrine'], `${controlBoxLabel('sortie', t)} + ${controlBoxLabel('vitrine', t)}`)}
          {boxCard(['caisseSheet'])}
          {boxCard(['depense'])}
          {boxCard(['impayes'])}
          {boxCard(['offerts'])}
          {boxCard(['argent'])}

          {/* Rapport de contrôle — formule corrigée */}
          <h3 className="px-2 pt-2 text-lg font-extrabold text-navy">{t('reportTitle')}</h3>
          <div className="space-y-3">
            {missing.length > 0 ? (
              <div className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-orange">
                {t('missingInfo')} {missing.map((b) => controlBoxLabel(b, t)).join(', ')}
              </div>
            ) : (
              <div className="rounded-2xl bg-green/10 px-4 py-3 text-sm font-bold text-green">{t('nothingMissing')}</div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white p-3 text-center shadow-sm">
                <div className="text-xs font-bold text-slate-500">{t('expectedRealCash')}</div>
                <div className="mt-1 text-xl font-extrabold text-navy">{money(expectedReal, lang)}</div>
                <div className="mt-1 text-xs font-semibold text-slate-400">
                  {boxTotals.caisseSheet > 0
                    ? `${t('boxCaisseSheet')} − (${t('boxDepense')} + ${t('boxImpayes')} + ${t('boxOfferts')})`
                    : `${t('boxSortie')} − ${t('boxVitrine')} − (${t('boxDepense')} + ${t('boxImpayes')} + ${t('boxOfferts')})`}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-3 text-center shadow-sm">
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

            {/* Voyant : ROUGE si manque en caisse, sinon VERT */}
            <div
              className={`flex flex-col items-center gap-1 rounded-3xl py-6 text-center ${
                profitable ? 'bg-green text-white' : 'bg-red text-white'
              }`}
            >
              <div className={`h-10 w-10 rounded-full shadow-inner ${profitable ? 'bg-white/40' : 'bg-white/30'}`} />
              <div className="text-xs font-bold uppercase tracking-wide opacity-90">{t('profitableMsg')}</div>
              <div className="text-2xl font-extrabold">{profitable ? t('lightGreen') : t('anomalyCash')}</div>
              {cashMissing && (
                <div className="mt-1 rounded-2xl bg-white/20 px-4 py-2 text-lg font-extrabold">
                  {t('gap')} : {money(Math.abs(diff), lang)}
                </div>
              )}
              <p className="mt-1 px-3 text-sm font-semibold leading-snug">
                {profitable ? t('adviceGood') : t('adviceMissing')}
              </p>
            </div>
          </div>
        </div>
      )}

      {boxForm()}

      {/* Contrôle détaillé (modal existant) */}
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
