import { useRef, useState } from 'react';
import { Camera, Check, Minus, Plus, Trash2, Warehouse } from 'lucide-react';
import { Modal, BigButton, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, CountRow, Lang } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { uid } from '@/lib/store';
import { analyzeBurst } from '@/lib/vision';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  open: boolean;
  onClose: () => void;
  state: AppState;
  actions: AppActions;
}

type ModuleId = 'vitrine' | 'stockRoom';
type Draft = { rows: CountRow[]; photos: string[] } | null;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read error'));
    reader.readAsDataURL(file);
  });
}

const ACT_LABEL: Record<string, 'actShop' | 'actBakery' | 'actCafe' | 'actBoutique'> = {
  shop: 'actShop',
  bakery: 'actBakery',
  cafe: 'actCafe',
  boutique: 'actBoutique',
};

export function VitrineStockScreen({ t, lang, open, onClose, state, actions }: Props) {
  const [tab, setTab] = useState<ModuleId>('vitrine');
  const [draft, setDraft] = useState<Draft>(null);
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [error, setError] = useState('');
  const [casseRow, setCasseRow] = useState<CountRow | null>(null);
  const [casseQty, setCasseQty] = useState('1');
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const module = tab === 'vitrine' ? state.vitrine : state.stockRoom;
  const currency = state.shop?.currency ?? 'DT';
  const activity = state.shop?.activity ?? 'cafe';
  const knownNames = [
    ...state.menuItems.map((m) => m.name),
    ...module.t0.map((r) => r.name),
  ];

  const pickPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const photos: string[] = [];
    for (const f of Array.from(files)) photos.push(await readAsDataUrl(f));
    setDraft((d) => ({ rows: d?.rows ?? [], photos: [...(d?.photos ?? []), ...photos] }));
  };

  const analyze = async () => {
    if (!draft || draft.photos.length === 0) return;
    setBusy(true);
    setRejected(false);
    setError('');
    try {
      const result = await analyzeBurst(draft.photos, t(ACT_LABEL[activity]), knownNames, state.geminiKey);
      if (result.otherEstablishment) {
        setRejected(true);
        setDraft(null);
      } else {
        setDraft({ photos: draft.photos, rows: result.rows.map((r) => ({ id: uid(), name: r.name, qty: r.qty, price: r.price ?? 0 })) });
      }
    } catch {
      setError(t('readingDemo'));
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = (target: 't0' | 't1') => {
    if (!draft) return;
    if (target === 't0') actions.saveModuleT0(tab, draft.rows);
    else actions.saveModuleT1(tab, draft.rows);
    setDraft(null);
  };

  const finalRows: CountRow[] = module.t0.map((r0) => {
    const r1 = module.t1.find((x) => x.name.toLowerCase() === r0.name.toLowerCase());
    const sold = r0.qty - (r1?.qty ?? 0);
    return { id: r0.id, name: r0.name, qty: sold, price: r0.price };
  });
  const totalSales = finalRows.reduce((a, r) => a + r.qty * (r.price || 0), 0);

  const patchDraftRow = (id: string, patch: Partial<CountRow>) =>
    setDraft((d) => (d ? { ...d, rows: d.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) } : d));

  const removeDraftRow = (id: string) =>
    setDraft((d) => (d ? { ...d, rows: d.rows.filter((r) => r.id !== id) } : d));

  const RowTable = ({ rows, onPatch, onRemove }: { rows: CountRow[]; onPatch: (id: string, p: Partial<CountRow>) => void; onRemove?: (id: string) => void }) => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full min-w-[380px] text-sm">
        <thead>
          <tr className="bg-slate-100 text-navy">
            <th className="p-2 text-start font-extrabold">{t('fridgeItemName')}</th>
            <th className="p-2 text-center font-extrabold">{t('qtyLabel')}</th>
            <th className="p-2 text-end font-extrabold">{t('fridgeItemPrice')}</th>
            {onRemove && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-slate-100">
              <td className="p-2 font-bold text-navy">{r.name}</td>
              <td className="p-2 text-center">
                <input
                  type="number"
                  inputMode="numeric"
                  value={r.qty}
                  onChange={(e) => onPatch(r.id, { qty: parseAmount(e.target.value) || 0 })}
                  className="w-16 rounded-lg border-2 border-slate-200 px-2 py-1 text-center font-extrabold text-navy focus:border-navy focus:outline-none"
                />
              </td>
              <td className="p-2 text-end">
                <input
                  type="number"
                  inputMode="decimal"
                  value={r.price || ''}
                  placeholder="—"
                  onChange={(e) => onPatch(r.id, { price: parseAmount(e.target.value) || 0 })}
                  className="w-20 rounded-lg border-2 border-slate-200 px-2 py-1 text-end font-bold text-navy focus:border-navy focus:outline-none"
                />
              </td>
              {onRemove && (
                <td className="p-1.5">
                  <button
                    type="button"
                    aria-label={t('delete')}
                    onClick={() => onRemove(r.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Modal open={open} title={t('vitrineStock')} onClose={onClose}>
      {/* Tabs */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <PickOption selected={tab === 'vitrine'} onClick={() => { setTab('vitrine'); setDraft(null); }}>
          {t('tabVitrine')}
        </PickOption>
        <PickOption selected={tab === 'stockRoom'} onClick={() => { setTab('stockRoom'); setDraft(null); }}>
          {t('tabStockRoom')}
        </PickOption>
      </div>

      {rejected && (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-bold text-red">{t('photoRejected')}</p>
      )}
      {error && <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-orange">{error}</p>}

      {/* T0 */}
      <div className="rounded-3xl border-2 border-navy/15 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-navy">{t('reportT0')}</h3>
          {module.t0At && (
            <span className="text-xs font-bold text-slate-400">
              {new Date(module.t0At).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}
            </span>
          )}
        </div>
        {module.t0.length === 0 ? (
          <p className="mt-2 text-sm font-bold text-slate-400">{t('noT0')}</p>
        ) : (
          <div className="mt-2">
            <RowTable
              rows={module.t0}
              onPatch={(id, p) => {
                const next = module.t0.map((r) => (r.id === id ? { ...r, ...p } : r));
                if (tab === 'vitrine') actions.saveModuleT0('vitrine', next);
                else actions.saveModuleT0('stockRoom', next);
              }}
            />
          </div>
        )}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setDraft({ rows: [], photos: [] });
              setRejected(false);
              setError('');
              setTimeout(() => fileRef.current?.click(), 50);
            }}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-navy px-3 text-base font-extrabold text-white active:bg-navy/85"
          >
            <Camera className="h-5 w-5" />
            {t('burstPhotos')}
          </button>
          {tab === 'stockRoom' && (
            <button
              type="button"
              onClick={() => setArrivalOpen(true)}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-green px-3 text-base font-extrabold text-white active:bg-green/85"
            >
              <Plus className="h-5 w-5" />
              {t('supplierArrival')}
            </button>
          )}
        </div>
      </div>

      {/* T1 */}
      <div className="mt-4 rounded-3xl border-2 border-navy/15 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-navy">{t('reportT1')}</h3>
          {module.t1At && (
            <span className="text-xs font-bold text-slate-400">
              {new Date(module.t1At).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}
            </span>
          )}
        </div>
        {module.t1.length === 0 ? (
          <p className="mt-2 text-sm font-bold text-slate-400">{t('noT1')}</p>
        ) : (
          <div className="mt-2">
            <RowTable
              rows={module.t1}
              onPatch={(id, p) => {
                const next = module.t1.map((r) => (r.id === id ? { ...r, ...p } : r));
                if (tab === 'vitrine') actions.saveModuleT1('vitrine', next);
                else actions.saveModuleT1('stockRoom', next);
              }}
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setDraft({ rows: [], photos: [] });
            setRejected(false);
            setError('');
            setTimeout(() => fileRef.current?.click(), 50);
          }}
          className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-navy px-3 text-base font-extrabold text-white active:bg-navy/85"
        >
          <Camera className="h-5 w-5" />
          {t('burstPhotos')}
        </button>
      </div>

      {/* Rapport Final */}
      <div className="mt-4 rounded-3xl border-2 border-green/40 bg-green/5 p-4">
        <h3 className="text-base font-extrabold text-navy">{t('reportFinal')}</h3>
        {module.t0.length === 0 ? (
          <p className="mt-2 text-sm font-bold text-slate-400">{t('noT0')}</p>
        ) : (
          <>
            <div className="mt-2">
              <RowTable rows={finalRows} onPatch={() => {}} />
            </div>
            <div className="mt-3 rounded-2xl bg-white p-3 text-center">
              <div className="text-xs font-bold text-slate-500">{t('totalSales')}</div>
              <div className="text-2xl font-extrabold text-green">{money(totalSales, lang, currency)}</div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <BigButton
                label={t('saveInApp')}
                variant="green"
                onClick={() => {
                  actions.promoteT1ToT0(tab);
                  setDraft(null);
                }}
              />
              <BigButton
                label={t('deleteCancel')}
                variant="danger"
                onClick={() => {
                  if (tab === 'vitrine') actions.saveModuleT1('vitrine', []);
                  else actions.saveModuleT1('stockRoom', []);
                }}
              />
            </div>
          </>
        )}
      </div>

      {/* Casse dialog */}
      <Modal open={!!casseRow} title={t('casseBtn')} onClose={() => setCasseRow(null)}>
        <div className="space-y-4">
          <p className="text-base font-bold text-navy">{casseRow?.name}</p>
          <BigButton label={t('casseQty') + ': ' + casseQty} variant="orange" onClick={() => {}} />
          <input
            type="number"
            inputMode="numeric"
            value={casseQty}
            onChange={(e) => setCasseQty(e.target.value)}
            className="w-full rounded-2xl border-2 border-slate-200 px-4 py-4 text-center text-2xl font-extrabold text-navy focus:border-navy focus:outline-none"
          />
          <BigButton
            label={t('confirm')}
            variant="orange"
            onClick={() => {
              if (casseRow) actions.applyCasse(tab, casseRow.id, parseAmount(casseQty) || 0);
              setCasseRow(null);
              setCasseQty('1');
            }}
          />
        </div>
      </Modal>

      {/* Arrival dialog: photo facture / réserve */}
      <Modal open={arrivalOpen} title={t('supplierArrival')} onClose={() => setArrivalOpen(false)}>
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setDraft({ rows: [], photos: [] });
              setArrivalOpen(false);
              setTimeout(() => fileRef.current?.click(), 50);
            }}
            className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-2xl bg-navy px-4 text-lg font-extrabold text-white"
          >
            <Camera className="h-6 w-6" />
            {t('takePhotoChoice')}
          </button>
          <p className="text-sm font-semibold text-slate-500">{t('supplierPricesHint')}</p>
        </div>
      </Modal>

      {/* Draft (photos + rows preview) */}
      <Modal open={!!draft} title={t('readTable')} onClose={() => setDraft(null)}>
        {draft && (
          <div className="space-y-4">
            {draft.photos.length > 0 && (
              <ul className="grid grid-cols-3 gap-2">
                {draft.photos.map((p, i) => (
                  <li key={i} className="relative">
                    <img src={p} alt="" className="h-20 w-full rounded-xl object-cover" />
                    <button
                      type="button"
                      aria-label={t('delete')}
                      onClick={() => setDraft({ ...draft, photos: draft.photos.filter((_, x) => x !== i) })}
                      className="absolute -end-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-red text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {busy ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-6 text-lg font-bold text-slate-500">
                <Warehouse className="h-6 w-6 animate-pulse" />
                {t('fridgeGenerating')}
              </div>
            ) : (
              <>
                {draft.rows.length > 0 && <RowTable rows={draft.rows} onPatch={patchDraftRow} onRemove={removeDraftRow} />}
                <div className="grid grid-cols-2 gap-2">
                  <BigButton
                    label={t('addPhoto')}
                    variant="primary"
                    onClick={() => fileRef.current?.click()}
                  />
                  <BigButton
                    label={t('okValidate')}
                    variant="green"
                    onClick={() => void analyze()}
                    disabled={draft.photos.length === 0}
                  />
                </div>
                {draft.rows.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    <BigButton label={t('reportT0').split(' ')[0] + ' — ' + t('saveInApp')} variant="green" onClick={() => saveDraft('t0')} />
                    <BigButton label={t('reportT1').split(' ')[0] + ' — ' + t('saveInApp')} variant="orange" onClick={() => saveDraft('t1')} />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Modal>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void pickPhotos(e.target.files);
          e.target.value = '';
        }}
      />
    </Modal>
  );
}
