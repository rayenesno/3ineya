import { useState } from 'react';
import { Check, Lock, Store as StoreIcon } from 'lucide-react';
import { BigButton, Field, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { Activity, Currency, Lang, Shop } from '@/lib/types';
import type { AppActions } from '@/lib/store';

const ACTIVITIES: Activity[] = ['shop', 'bakery', 'cafe', 'boutique'];
const ACT_KEY: Record<Activity, 'actShop' | 'actBakery' | 'actCafe' | 'actBoutique'> = {
  shop: 'actShop',
  bakery: 'actBakery',
  cafe: 'actCafe',
  boutique: 'actBoutique',
};
const CURRENCIES: Currency[] = ['DT', 'EUR', 'USD', 'MAD', 'DZD'];
const CURRENCY_COUNTRY: Record<Currency, string> = {
  DT: 'Tunisie',
  EUR: 'Euro',
  USD: 'USD',
  MAD: 'Maroc',
  DZD: 'Algérie',
};

export function WelcomeScreen({
  t,
  lang,
  actions,
}: {
  t: T;
  lang: Lang;
  actions: AppActions;
}) {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [activity, setActivity] = useState<Activity | null>(null);
  const [currency, setCurrency] = useState<Currency>('DT');

  const submit = () => {
    if (!name.trim() || !activity) return;
    actions.setupShop({
      name: name.trim(),
      city: city.trim(),
      activity,
      currency,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-navy" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-lg space-y-5">
        <div className="text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-navy shadow-lg">
            <StoreIcon className="h-10 w-10 text-white" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold">{t('welcomeTitle')}</h1>
          <p className="mt-2 text-base font-semibold text-slate-500">{t('welcomeDesc')}</p>
        </div>

        <div className="space-y-4 rounded-3xl bg-white p-5 shadow-md">
          <Field label={t('shopName')} value={name} onChange={setName} placeholder={t('shopNamePlaceholder')} />
          <Field label={t('shopCity')} value={city} onChange={setCity} placeholder={t('shopCityPlaceholder')} />

          <div>
            <p className="mb-2 text-base font-bold text-navy">{t('chooseActivity')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ACTIVITIES.map((a) => (
                <PickOption key={a} selected={activity === a} onClick={() => setActivity(a)}>
                  {t(ACT_KEY[a])}
                </PickOption>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-base font-bold text-navy">{t('chooseCurrency')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CURRENCIES.map((c) => (
                <PickOption key={c} selected={currency === c} onClick={() => setCurrency(c)}>
                  {c} · {CURRENCY_COUNTRY[c]}
                </PickOption>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-orange">
            <Lock className="mt-0.5 h-5 w-5 shrink-0" />
            {t('shopLocked')}
          </div>

          <BigButton
            label={t('confirm')}
            variant="green"
            onClick={submit}
            disabled={!name.trim() || !city.trim() || !activity}
          />
        </div>
      </div>
    </div>
  );
}

export function ShopLockBadge({
  t,
  shop,
  onUnlockRequest,
}: {
  t: T;
  shop: Shop;
  onUnlockRequest: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onUnlockRequest}
      className="flex w-full items-center justify-between gap-2 border-b border-white/10 bg-navy-light px-4 py-2 text-start"
    >
      <span className="flex min-w-0 items-center gap-2">
        <StoreIcon className="h-5 w-5 shrink-0 text-green-400" />
        <span className="truncate text-sm font-extrabold text-white">
          {shop.name}
          {shop.city ? ` - ${shop.city}` : ''}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-xs font-bold text-white/80">
        <Check className="h-3.5 w-3.5" />
        {t(ACT_KEY[shop.activity])}
      </span>
    </button>
  );
}

export function ShopUnlockDialog({
  t,
  open,
  onClose,
  actions,
}: {
  t: T;
  open: boolean;
  onClose: () => void;
  actions: AppActions;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (actions.unlockShopEdit(code)) {
      setCode('');
      setError('');
      onClose();
    } else {
      setError(t('wrongMaster'));
    }
  };

  return (
    <Modalish open={open} title={t('masterCodePrompt')} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-base font-bold text-navy">{t('shopLocked')}</p>
        <Field label={t('masterCodePrompt')} value={code} onChange={setCode} placeholder="3INEYA2026" />
        {error && <p className="text-base font-bold text-red">{error}</p>}
        <BigButton label={t('confirm')} variant="primary" onClick={submit} />
      </div>
    </Modalish>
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
