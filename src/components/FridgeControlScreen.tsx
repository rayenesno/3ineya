import { useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Plus, Snowflake, Trash2 } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { analyzeFridge } from '@/lib/vision';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  open: boolean;
  onClose: () => void;
  state: AppState;
  actions: AppActions;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read error'));
    reader.readAsDataURL(file);
  });
}

export function FridgeControlScreen({ t, lang, open, onClose, state, actions }: Props) {
  const [refName, setRefName] = useState('');
  const [pendingRefPhoto, setPendingRefPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refInput = useRef<HTMLInputElement>(null);
  const fridgeInput = useRef<HTMLInputElement>(null);

  const { fridgeRefs, fridgePhotos, fridgeResults } = state;

  const pickRefPhoto = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const first = files[0];
    setPendingRefPhoto(await readAsDataUrl(first));
    if (files.length > 1) {
      // Extra photos go in with the typed name directly
      const name = refName.trim() || t('fridgeItemName');
      for (let i = 1; i < files.length; i++) {
        actions.addFridgeRef(name, await readAsDataUrl(files[i]));
      }
    }
  };

  const confirmRef = () => {
    const name = refName.trim();
    if (!name || !pendingRefPhoto) return;
    actions.addFridgeRef(name, pendingRefPhoto);
    setRefName('');
    setPendingRefPhoto(null);
  };

  const pickFridgePhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const photos: string[] = [];
    for (const f of Array.from(files)) photos.push(await readAsDataUrl(f));
    actions.addFridgePhotos(photos);
  };

  const generate = async () => {
    setError('');
    if (fridgeRefs.length === 0) {
      setError(t('fridgeNoRefs'));
      return;
    }
    if (fridgePhotos.length === 0) {
      setError(t('fridgeNoPhotos'));
      return;
    }
    setBusy(true);
    try {
      const rows = await analyzeFridge(
        fridgeRefs.map((r) => r.name),
        fridgeRefs.map((r) => r.photo ?? ''),
        fridgePhotos,
        state.geminiKey,
      );
      const results = fridgeRefs.map((r) => {
        const match = rows.find((x) => x.name.toLowerCase().includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(x.name.toLowerCase()));
        return { id: r.id, name: r.name, photo: r.photo, qty: match?.qty ?? 0, price: 0 };
      });
      actions.setFridgeResults(results);
    } catch {
      setError(`Gemini · ${lang === 'ar' ? 'فشل التحليل' : 'analyse impossible'}`);
    } finally {
      setBusy(false);
    }
  };

  const updateResult = (id: string, patch: Partial<{ qty: number; price: number }>) =>
    actions.setFridgeResults(fridgeResults.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const totalItems = fridgeResults.reduce((a, r) => a + (r.qty || 0), 0);
  const totalValue = fridgeResults.reduce((a, r) => a + (r.qty || 0) * (r.price || 0), 0);

  return (
    <Modal open={open} title={t('fridgeControl')} onClose={onClose}>
      <div className="space-y-5">
        {/* Zone 1 — reference articles */}
        <div className="rounded-3xl border-2 border-navy/15 bg-white p-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-navy">
            <Snowflake className="h-6 w-6 text-navy" />
            {t('fridgeZone1')}
          </h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">{t('fridgeZone1Hint')}</p>

          <Field label={t('productArticle')} value={refName} onChange={setRefName} placeholder="Ex : Canette Coca-Cola" />
          <input
            ref={refInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void pickRefPhoto(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => refInput.current?.click()}
              className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-navy px-4 text-base font-extrabold text-white active:bg-navy/85"
            >
              <Camera className="h-5 w-5" />
              {t('addPhotoBtn')}
            </button>
            {pendingRefPhoto && (
              <button
                type="button"
                onClick={confirmRef}
                disabled={!refName.trim()}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-green px-4 text-base font-extrabold text-white disabled:opacity-40"
              >
                <Plus className="h-5 w-5" />
                {refName.trim() || t('productArticle')}
              </button>
            )}
          </div>
          {pendingRefPhoto && (
            <img src={pendingRefPhoto} alt="" className="mt-2 h-24 w-24 rounded-xl object-cover" />
          )}

          {fridgeRefs.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {fridgeRefs.map((r) => (
                <li key={r.id} className="relative">
                  <img src={r.photo} alt={r.name} className="h-20 w-full rounded-xl object-cover" />
                  <span className="absolute inset-x-1 bottom-1 truncate rounded-lg bg-navy/80 px-1.5 py-0.5 text-center text-xs font-bold text-white">
                    {r.name}
                  </span>
                  <button
                    type="button"
                    aria-label={t('delete')}
                    onClick={() => actions.deleteFridgeRef(r.id)}
                    className="absolute -end-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-red text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Zone 2 — fridge photos */}
        <div className="rounded-3xl border-2 border-navy/15 bg-white p-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-navy">
            <Camera className="h-6 w-6 text-navy" />
            {t('fridgeZone2')}
          </h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">{t('fridgeZone2Hint')}</p>
          <input
            ref={fridgeInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void pickFridgePhotos(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fridgeInput.current?.click()}
            className="mt-2 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-navy px-4 text-base font-extrabold text-white active:bg-navy/85"
          >
            <Camera className="h-5 w-5" />
            {t('addPhotoBtn')}
          </button>
          {fridgePhotos.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2">
              {fridgePhotos.map((p, i) => (
                <li key={i} className="relative">
                  <img src={p} alt="" className="h-20 w-full rounded-xl object-cover" />
                  <button
                    type="button"
                    aria-label={t('delete')}
                    onClick={() => actions.deleteFridgePhoto(i)}
                    className="absolute -end-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-red text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-base font-bold text-red">{error}</p>}

        <BigButton
          label={busy ? t('fridgeGenerating') : t('fridgeGenerate')}
          variant="primary"
          onClick={() => void generate()}
          disabled={busy}
        />

        {/* Report */}
        {fridgeResults.length > 0 && (
          <div className="rounded-3xl border-2 border-green/40 bg-green/5 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-navy">{t('fridgeReport')}</h3>
              <span className="text-xs font-bold text-slate-500">
                {t('fridgeCountedAt')}{' '}
                {new Date().toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}
              </span>
            </div>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="bg-slate-100 text-navy">
                    <th className="p-2 text-start font-extrabold">{t('fridgeItemName')}</th>
                    <th className="p-2 text-center font-extrabold">{t('fridgeItemQty')}</th>
                    <th className="p-2 text-end font-extrabold">{t('fridgeItemPrice')}</th>
                    <th className="p-2 text-end font-extrabold">{t('fridgeItemTotal')}</th>
                  </tr>
                </thead>
                <tbody>
                  {fridgeResults.map((r) => (
                    <tr key={r.id} className="border-t border-slate-100">
                      <td className="p-2 font-bold text-navy">{r.name}</td>
                      <td className="p-2 text-center">
                        <input
                          type="number"
                          inputMode="numeric"
                          value={r.qty}
                          onChange={(e) => updateResult(r.id, { qty: parseAmount(e.target.value) || 0 })}
                          className="w-16 rounded-lg border-2 border-slate-200 px-2 py-1 text-center font-extrabold text-navy focus:border-navy focus:outline-none"
                        />
                      </td>
                      <td className="p-2 text-end">
                        <input
                          type="number"
                          inputMode="decimal"
                          value={r.price || ''}
                          placeholder="0"
                          onChange={(e) => updateResult(r.id, { price: parseAmount(e.target.value) || 0 })}
                          className="w-20 rounded-lg border-2 border-slate-200 px-2 py-1 text-end font-bold text-navy focus:border-navy focus:outline-none"
                        />
                      </td>
                      <td className="p-2 text-end font-extrabold text-navy">
                        {money((r.qty || 0) * (r.price || 0), lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-navy p-4 text-center text-white">
                <div className="text-xs font-bold text-white/75">{t('fridgeTotalItems')}</div>
                <div className="mt-1 text-3xl font-extrabold">{totalItems}</div>
              </div>
              <div className="rounded-2xl bg-green p-4 text-center text-white">
                <div className="text-xs font-bold text-white/75">{t('fridgeTotalValue')}</div>
                <div className="mt-1 text-3xl font-extrabold">{money(totalValue, lang)}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function CollapsibleSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-white shadow-md">
      <button
        type="button"
        onClick={onToggle}
        className="flex min-h-[64px] w-full items-center justify-between px-5 text-start text-xl font-extrabold text-navy"
      >
        {title}
        {open ? <ChevronUp className="h-6 w-6" /> : <ChevronDown className="h-6 w-6" />}
      </button>
      {open && <div className="px-2 pb-2">{children}</div>}
    </div>
  );
}
