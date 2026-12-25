import { useRef, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Home,
  Layers,
  Minus,
  PackageOpen,
  Plus,
  Receipt,
  RotateCw,
  ScanLine,
  Settings,
  Trash2,
} from 'lucide-react';
import { Modal, Field, BigButton, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang, ScanRow, ScanType } from '@/lib/types';
import { parseAmount } from '@/lib/format';
import { analyzePhoto } from '@/lib/vision';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  open: boolean;
  onClose: () => void;
  geminiKey: string;
  actions: AppActions;
}

export function ScanScreen({ t, lang, open, onClose, geminiKey, actions }: Props) {
  const [type, setType] = useState<ScanType | null>(null);
  const [zone, setZone] = useState<'local' | 'home'>('local');
  const [photo, setPhoto] = useState<string | null>(null);
  const [rows, setRows] = useState<ScanRow[]>([]);
  const [merged, setMerged] = useState<ScanRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyInput, setKeyInput] = useState(geminiKey);
  const fileRef = useRef<HTMLInputElement>(null);

  const types: { id: ScanType; label: string; desc: string; Icon: typeof ScanLine; num: number }[] = [
    { num: 1, id: 'menu', label: t('scanMenu'), desc: t('scanMenuDesc'), Icon: BookOpen },
    { num: 2, id: 'cashier', label: t('scanCashier'), desc: t('scanCashierDesc'), Icon: ClipboardList },
    { num: 3, id: 'invoice', label: t('scanInvoice'), desc: t('scanInvoiceDesc'), Icon: Receipt },
    { num: 4, id: 'stockscan', label: t('scanStock'), desc: t('scanStockDesc'), Icon: Home },
    { num: 5, id: 'sortie', label: t('scanSortie'), desc: t('scanSortieDesc'), Icon: PackageOpen },
    { num: 6, id: 'sortie', label: t('controlExpress'), desc: t('reportTitle'), Icon: ScanLine },
    { num: 7, id: 'count', label: t('scanCount'), desc: t('scanCountDesc'), Icon: Layers },
  ];

  const reset = () => {
    setType(null);
    setPhoto(null);
    setRows([]);
    setMerged([]);
    setBusy(false);
    setError('');
    setConfirmDelete(false);
    setEditMode(false);
  };

  const close = () => {
    reset();
    onClose();
  };

  const pickPhoto = () => fileRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !type) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      setPhoto(dataUrl);
      setBusy(true);
      setError('');
      try {
        const result = await analyzePhoto(type, dataUrl, geminiKey);
        setRows(result.rows);
        if (type === 'count') setMerged((m) => [...m, ...result.rows]);
      } catch {
        const fallback = await analyzePhoto(type, dataUrl, '');
        setRows(fallback.rows);
        if (type === 'count') setMerged((m) => [...m, ...fallback.rows]);
        setError(t('readingDemo'));
      } finally {
        setBusy(false);
      }
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsDataURL(f);
  };

  const deletePhoto = () => {
    actions.logAction('photoDel', type ?? '');
    setPhoto(null);
    setRows([]);
    setConfirmDelete(false);
  };

  const validate = () => {
    if (!type) return;
    if (type === 'count') {
      actions.importCountRows(merged);
    } else if (type === 'sortie') {
      actions.importSortieRows(rows);
    } else if (type === 'menu') {
      actions.importMenuRows(rows);
    } else if (type === 'cashier') {
      actions.importCashierRows(rows);
    } else if (type === 'invoice') {
      actions.importInvoiceRows(rows, true);
    } else if (type === 'stockscan') {
      actions.importStockRows(rows, zone);
    }
    actions.logAction('photoOk', `${type} · ${rows.length}`);
    reset();
    onClose();
  };

  const adjustQty = (idx: number, delta: number) => {
    const apply = (rs: ScanRow[]) =>
      rs.map((r, i) => (i === idx ? { ...r, qty: Math.max(0, Math.round((r.qty + delta) * 100) / 100) } : r));
    if (type === 'count') setMerged(apply);
    else setRows(apply);
  };

  const currentRows = type === 'count' ? merged : rows;
  const label = type ? types.find((x) => x.id === type)?.label ?? '' : '';
  const isCount = type === 'count';

  return (
    <Modal open={open} title={t('scanTitle')} onClose={close}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={onFile}
      />

      {!type ? (
        <div className="space-y-3">
          <p className="text-base font-bold text-navy">{t('scanChoose')}</p>
          {types.map(({ num, id, label: l, desc, Icon }) => (
            <button
              key={`${num}-${l}`}
              type="button"
              onClick={() => {
                if (num === 6) {
                  // choice 6 opens the control express page
                  setType('sortie');
                } else {
                  setType(id);
                }
              }}
              className="flex w-full items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-start active:border-navy"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-lg font-extrabold text-white">
                {num}
              </span>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy/10">
                <Icon className="h-7 w-7 text-navy" />
              </span>
              <span className="min-w-0">
                <span className="block text-lg font-extrabold text-navy">{l}</span>
                <span className="block text-sm font-semibold text-slate-500">{desc}</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 text-base font-bold text-slate-600"
          >
            <Settings className="h-5 w-5" />
            {t('settingsTitle')}
          </button>
        </div>
      ) : !photo ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-navy/5 px-4 py-3 text-lg font-extrabold text-navy">{label}</div>
          {type === 'stockscan' && (
            <div className="space-y-2">
              <p className="text-base font-bold text-navy">{t('scanToZone')}</p>
              <PickOption selected={zone === 'local'} onClick={() => setZone('local')}>
                {t('zoneLocal')}
              </PickOption>
              <PickOption selected={zone === 'home'} onClick={() => setZone('home')}>
                {t('zoneHome')}
              </PickOption>
            </div>
          )}
          <BigButton label={t('takePhoto')} variant="primary" onClick={pickPhoto} />
          <BigButton label={t('cancel')} variant="ghost" onClick={() => setType(null)} />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Photo always on top */}
          <div className="relative">
            <img src={photo} alt={t('photo')} className="max-h-56 w-full rounded-2xl object-cover" />
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="absolute bottom-2 end-2 flex min-h-[48px] items-center gap-1.5 rounded-xl bg-red px-3 text-sm font-extrabold text-white shadow-lg"
            >
              <Trash2 className="h-5 w-5" />
              {t('deletePhoto')}
            </button>
          </div>

          {/* Read table */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy">{t('readTable')}</h3>
              {!geminiKey && (
                <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-orange">
                  {t('readingDemo')}
                </span>
              )}
            </div>
            {busy ? (
              <div className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-6 text-lg font-bold text-slate-500">
                <RotateCw className="h-6 w-6 animate-spin" />
                ...
              </div>
            ) : (
              <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200">
                <table className="w-full text-base">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="p-2 text-start font-extrabold text-navy">{t('description')}</th>
                      <th className="p-2 text-end font-extrabold text-navy">{t('qtyLabel')}</th>
                      {(type === 'menu' || type === 'cashier' || type === 'sortie') && (
                        <th className="p-2 text-end font-extrabold text-navy">{t('priceLabel')}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {currentRows.map((r, idx) => (
                      <tr key={idx} className="border-t border-slate-100">
                        <td className="p-2 font-bold text-navy">{r.name}</td>
                        <td className="p-2 text-end font-extrabold text-navy">
                          {editMode ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => adjustQty(idx, -1)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200 text-navy"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              {r.qty}
                              <button
                                type="button"
                                onClick={() => adjustQty(idx, +1)}
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200 text-navy"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </span>
                          ) : (
                            r.qty
                          )}
                        </td>
                        {(type === 'menu' || type === 'cashier' || type === 'sortie') && (
                          <td className="p-2 text-end font-bold text-slate-500">{r.price ?? '—'}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {error && <p className="text-base font-bold text-orange">{error}</p>}
          {isCount && merged.length > 0 && (
            <div className="rounded-2xl bg-green/10 px-4 py-3 text-center text-lg font-extrabold text-green">
              {t('scanCount')} : {merged.reduce((a, r) => a + r.qty, 0)}
            </div>
          )}

          {/* 3 big action buttons */}
          <div className="space-y-2">
            {isCount ? (
              <>
                <BigButton label={t('addPhoto')} variant="primary" onClick={pickPhoto} />
                <BigButton label={t('okValidate')} variant="green" onClick={validate} />
              </>
            ) : (
              <BigButton label={t('okValidate')} variant="green" onClick={validate} />
            )}
            <BigButton label={t('retakePhoto')} variant="orange" onClick={pickPhoto} />
            <BigButton label={t('fixNumber')} variant="primary" onClick={() => setEditMode((v) => !v)} />
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setType(null)} />
          </div>
        </div>
      )}

      {/* Delete confirm with replace choice */}
      <Modal open={confirmDelete} title={t('replacePhotoTitle')} onClose={() => setConfirmDelete(false)}>
        <div className="space-y-3">
          <BigButton
            label={t('yesReplace')}
            variant="danger"
            onClick={() => {
              actions.logAction('photoDel', type ?? '');
              setConfirmDelete(false);
              setPhoto(null);
              setRows([]);
              pickPhoto();
            }}
          />
          <BigButton
            label={t('noJustDelete')}
            variant="ghost"
            onClick={() => {
              setConfirmDelete(false);
              deletePhoto();
            }}
          />
        </div>
      </Modal>

      {/* AI settings */}
      <Modal open={settingsOpen} title={t('settingsTitle')} onClose={() => setSettingsOpen(false)}>
        <div className="space-y-4">
          <Field label={t('geminiKey')} value={keyInput} onChange={setKeyInput} placeholder="AIza..." />
          <p className="text-sm font-semibold text-slate-500">{t('geminiKeyHint')}</p>
          <BigButton
            label={t('saveKey')}
            variant="green"
            onClick={() => {
              actions.setGeminiKey(keyInput.trim());
              setSettingsOpen(false);
            }}
          />
        </div>
      </Modal>
    </Modal>
  );
}
