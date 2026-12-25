import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Home,
  MessageCircle,
  PackageOpen,
  PackageCheck,
  Pencil,
  Plus,
  Store,
  Truck,
} from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang, StockItem } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { lowStockItems, portionsLeft, type AppActions } from '@/lib/store';
import { openWhatsapp } from '@/lib/whatsapp';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
}

type Sheet =
  | { type: 'newItem' }
  | { type: 'editItem'; item: StockItem }
  | { type: 'transferHome'; item: StockItem }
  | { type: 'parcel'; item: StockItem }
  | { type: 'openPacket'; item: StockItem }
  | null;

export function StockScreen({ t, lang, state, actions }: Props) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [min, setMin] = useState('');
  const [ppu, setPpu] = useState('');
  const [phone, setPhone] = useState('');
  const [qty, setQty] = useState('');
  const [error, setError] = useState('');

  const low = useMemo(() => lowStockItems(state.stock), [state.stock]);

  const resetForm = (item?: StockItem) => {
    setError('');
    if (item) {
      setName(item.name);
      setUnit(item.unit);
      setMin(String(item.min));
      setPpu(String(item.portionsPerUnit || ''));
      setPhone(item.supplierPhone);
    } else {
      setName('');
      setUnit('kg');
      setMin('');
      setPpu('');
      setPhone('');
    }
  };

  const saveItem = () => {
    const minV = parseAmount(min);
    if (!name.trim() || !Number.isFinite(minV) || minV < 0) {
      setError(t('invalidAmount'));
      return;
    }
    const payload = {
      name: name.trim(),
      unit: unit.trim() || 'kg',
      min: minV,
      local: 0,
      home: 0,
      ordered: 0,
      open: 0,
      portionsPerUnit: Math.max(0, parseAmount(ppu) || 0),
      supplierPhone: phone.trim(),
    };
    if (sheet?.type === 'editItem') {
      const item = sheet.item;
      actions.updateStockItem(item.id, payload);
    } else {
      actions.addStockItem(payload);
    }
    setSheet(null);
  };

  const transferHome = () => {
    if (sheet?.type !== 'transferHome') return;
    const v = parseAmount(qty);
    const item = sheet.item;
    if (!Number.isFinite(v) || v <= 0) {
      setError(t('invalidAmount'));
      return;
    }
    const use = Math.min(v, item.home);
    actions.updateStockItem(item.id, { home: item.home - use, local: item.local + use });
    setSheet(null);
  };

  const receiveParcel = (to: 'local' | 'home') => {
    if (sheet?.type !== 'parcel') return;
    const item = sheet.item;
    const q = parseAmount(qty);
    const use = Number.isFinite(q) && q > 0 ? Math.min(q, item.ordered) : item.ordered;
    if (to === 'local') actions.updateStockItem(item.id, { ordered: item.ordered - use, local: item.local + use });
    else actions.updateStockItem(item.id, { ordered: item.ordered - use, home: item.home + use });
    setSheet(null);
  };

  const openPacket = () => {
    if (sheet?.type !== 'openPacket') return;
    const item = sheet.item;
    const v = parseAmount(qty);
    if (!Number.isFinite(v) || v <= 0) {
      setError(t('invalidAmount'));
      return;
    }
    const fromLocal = Math.min(v, item.local);
    const rest = v - fromLocal;
    actions.updateStockItem(item.id, {
      local: item.local - fromLocal,
      open: item.open + v,
      home: item.home - rest,
    });
    setSheet(null);
  };

  const zoneCard = (
    title: string,
    icon: React.ReactNode,
    border: string,
    items: { item: StockItem; qty: number }[],
    empty: boolean,
  ) => (
    <div className={`rounded-3xl border-2 ${border} bg-white p-4 shadow-sm`}>
      <div className="flex items-center gap-2 text-lg font-extrabold text-navy">
        {icon}
        {title}
      </div>
      {empty ? (
        <p className="mt-2 text-base font-bold text-slate-400">{t('noItems')}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map(({ item, qty }) => (
            <li key={item.id} className="rounded-2xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-navy">{item.name}</div>
                  {item.portionsPerUnit > 0 && (
                    <div className="text-sm font-semibold text-slate-500">
                      {t('perPortion')} : ~{portionsLeft(item)} {lang === 'ar' ? 'حصة' : 'portions'}
                    </div>
                  )}
                </div>
                <div className="shrink-0 text-xl font-extrabold text-navy">
                  {Math.round(qty * 1000) / 1000} {item.unit}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-4 px-4 pt-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-navy">{t('stockTitle')}</h1>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setSheet({ type: 'newItem' });
          }}
          className="flex min-h-[52px] items-center gap-2 rounded-2xl bg-green px-4 py-2 text-lg font-extrabold text-white active:bg-green/85"
        >
          <Plus className="h-6 w-6" />
          {t('addItem')}
        </button>
      </div>

      {/* Low stock alert */}
      {low.length > 0 && (
        <div className="rounded-3xl border-2 border-orange bg-orange/5 p-4">
          <div className="flex items-center gap-2 text-lg font-extrabold text-orange">
            <AlertTriangle className="h-6 w-6" />
            {t('lowStock')} ({low.length})
          </div>
          <ul className="mt-3 space-y-2">
            {low.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-navy">{item.name}</div>
                  <div className="text-sm font-semibold text-slate-500">
                    {Math.round((item.local + item.home + item.open) * 1000) / 1000} {item.unit} / min {item.min}
                  </div>
                </div>
                {item.supplierPhone && (
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsapp(
                        item.supplierPhone,
                        lang === 'ar'
                          ? `مرحبا، نحتاج ${item.name} (${item.min} ${item.unit}). شكرا.`
                          : `Bonjour, nous avons besoin de ${item.name} (${item.min} ${item.unit}). Merci !`,
                      )
                    }
                    className="flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl bg-green px-3 py-2 text-sm font-extrabold text-white"
                  >
                    <MessageCircle className="h-5 w-5" />
                    {t('orderWhatsapp')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Zone Local */}
      {zoneCard(
        t('zoneLocal'),
        <Store className="h-6 w-6 text-navy" />,
        'border-navy/20',
        state.stock.map((item) => ({ item, qty: item.local })),
        state.stock.length === 0,
      )}

      {/* Zone Maison */}
      {zoneCard(
        t('zoneHome'),
        <Home className="h-6 w-6 text-orange" />,
        'border-orange/40',
        state.stock.map((item) => ({ item, qty: item.home })),
        state.stock.length === 0,
      )}

      {/* Zone Ouvert */}
      {zoneCard(
        t('zoneOpen'),
        <PackageOpen className="h-6 w-6 text-green" />,
        'border-green/40',
        state.stock.map((item) => ({ item, qty: item.open })),
        state.stock.length === 0,
      )}

      {/* Zone Payé non reçu */}
      {zoneCard(
        t('zoneOrdered'),
        <Truck className="h-6 w-6 text-slate-500" />,
        'border-slate-300',
        state.stock.filter((item) => item.ordered > 0).map((item) => ({ item, qty: item.ordered })),
        state.stock.filter((item) => item.ordered > 0).length === 0,
      )}

      {/* Per-item quick actions */}
      {state.stock.length > 0 && (
        <div className="space-y-3">
          {state.stock.map((item) => (
            <div key={item.id} className="rounded-3xl bg-white p-4 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-lg font-extrabold text-navy">{item.name}</div>
                  <div className="text-sm font-semibold text-slate-500">
                    {t('zoneLocal')} {item.local} · {t('zoneHome')} {item.home} · {t('zoneOpen')} {item.open} · {t('zoneOrdered')} {item.ordered} {item.unit}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetForm(item);
                    setSheet({ type: 'editItem', item });
                  }}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-navy"
                  aria-label={t('editItem')}
                >
                  <Pencil className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {item.home > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQty(String(Math.min(item.home, 1)));
                      setError('');
                      setSheet({ type: 'transferHome', item });
                    }}
                    className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-navy px-2 text-sm font-extrabold text-white"
                  >
                    <ArrowRightLeft className="h-5 w-5" />
                    {t('transferHomeLocal')}
                  </button>
                )}
                {item.ordered > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQty('');
                      setError('');
                      setSheet({ type: 'parcel', item });
                    }}
                    className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-green px-2 text-sm font-extrabold text-white"
                  >
                    <PackageCheck className="h-5 w-5" />
                    {t('parcelReceived')}
                  </button>
                )}
                {item.local + item.home > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQty('1');
                      setError('');
                      setSheet({ type: 'openPacket', item });
                    }}
                    className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl bg-orange px-2 text-sm font-extrabold text-white"
                  >
                    <PackageOpen className="h-5 w-5" />
                    {t('openPacket')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(t('deleteConfirm'))) actions.deleteStockItem(item.id);
                  }}
                  className="min-h-[52px] rounded-2xl bg-red-50 px-2 text-sm font-extrabold text-red"
                >
                  {t('delete')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New/Edit item modal */}
      <Modal
        open={sheet?.type === 'newItem' || sheet?.type === 'editItem'}
        title={sheet?.type === 'editItem' ? t('editItem') : t('addItem')}
        onClose={() => setSheet(null)}
      >
        <div className="space-y-4">
          <Field label={t('itemName')} value={name} onChange={setName} />
          <Field label={t('unit')} value={unit} onChange={setUnit} />
          <Field label={t('minThreshold')} value={min} onChange={setMin} type="number" />
          <Field label={t('portionsPerUnit')} value={ppu} onChange={setPpu} type="number" />
          <Field label={t('supplierPhone')} value={phone} onChange={setPhone} type="tel" placeholder="216..." />
          {error && <p className="text-base font-bold text-red">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setSheet(null)} />
            <BigButton label={t('save')} variant="green" onClick={saveItem} />
          </div>
        </div>
      </Modal>

      {/* Transfer home -> local */}
      <Modal open={sheet?.type === 'transferHome'} title={t('transferHomeLocalTitle')} onClose={() => setSheet(null)}>
        {sheet?.type === 'transferHome' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
              {sheet.item.name} · {t('zoneHome')} : {sheet.item.home} {sheet.item.unit}
            </div>
            <Field label={t('amount').replace('DT', sheet.item.unit)} value={qty} onChange={setQty} type="number" />
            {error && <p className="text-base font-bold text-red">{error}</p>}
            <BigButton label={t('transferHomeLocal')} variant="primary" onClick={transferHome} />
          </div>
        )}
      </Modal>

      {/* Parcel received */}
      <Modal open={sheet?.type === 'parcel'} title={t('parcelReceived')} onClose={() => setSheet(null)}>
        {sheet?.type === 'parcel' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
              {sheet.item.name} · {t('zoneOrdered')} : {sheet.item.ordered} {sheet.item.unit}
            </div>
            <Field label={t('orderedQty')} value={qty} onChange={setQty} type="number" placeholder={String(sheet.item.ordered)} />
            {error && <p className="text-base font-bold text-red">{error}</p>}
            <BigButton label={t('toLocal')} variant="green" onClick={() => receiveParcel('local')} />
            <BigButton label={t('toHome')} variant="orange" onClick={() => receiveParcel('home')} />
          </div>
        )}
      </Modal>

      {/* Open packet */}
      <Modal open={sheet?.type === 'openPacket'} title={t('openPacket')} onClose={() => setSheet(null)}>
        {sheet?.type === 'openPacket' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
              {sheet.item.name} · {t('zoneLocal')} : {sheet.item.local} {sheet.item.unit}
            </div>
            <Field label={t('openQty')} value={qty} onChange={setQty} type="number" />
            {error && <p className="text-base font-bold text-red">{error}</p>}
            <BigButton label={t('openPacket')} variant="orange" onClick={openPacket} />
          </div>
        )}
      </Modal>
    </div>
  );
}
