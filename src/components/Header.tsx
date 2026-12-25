import { useEffect, useRef, useState } from 'react';
import { Globe, Lock, Settings } from 'lucide-react';
import type { T } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { fmtRemaining } from '@/lib/format';
import { TRIAL_MS } from '@/lib/constants';

interface Props {
  t: T;
  lang: Lang;
  activated: boolean;
  trialStart: number;
  expired: boolean;
  onToggleLang: () => void;
  onLogoTap: () => void;
  onTestLock: () => void;
  onOpenSettings: () => void;
}

export function Header({
  t,
  lang,
  activated,
  trialStart,
  expired,
  onToggleLang,
  onLogoTap,
  onTestLock,
  onOpenSettings,
}: Props) {
  const [remaining, setRemaining] = useState(() => TRIAL_MS - (Date.now() - trialStart));
  const taps = useRef<number[]>([]);

  useEffect(() => {
    if (activated || expired) return;
    const id = setInterval(
      () => setRemaining(TRIAL_MS - (Date.now() - trialStart)),
      30000,
    );
    return () => clearInterval(id);
  }, [activated, expired, trialStart]);

  const handleTap = () => {
    const now = Date.now();
    taps.current = taps.current.filter((x) => now - x < 600);
    taps.current.push(now);
    if (taps.current.length >= 3) {
      taps.current = [];
      onLogoTap();
    }
  };

  const msLeft = Math.max(0, TRIAL_MS - (Date.now() - trialStart));

  return (
    <header className="sticky top-0 z-40 bg-navy text-white shadow-md">
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 pt-3">
        <button
          type="button"
          onClick={handleTap}
          className="flex select-none items-center gap-3 rounded-lg py-1 text-left active:scale-95 transition-transform"
        >
          <img src="/icon.svg" alt="3ineya" className="h-11 w-11 rounded-xl bg-navy-light shadow-sm" />
          <span>
            <span className="block text-2xl font-extrabold tracking-tight">
              3ineya <span className="text-green-400">|</span> عينيّا
            </span>
            <span className="block text-xs text-white/70">{t('tagline')}</span>
          </span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="settings"
            className="flex h-[52px] w-[52px] items-center justify-center rounded-xl bg-white/10 active:bg-white/20 transition-colors"
          >
            <Settings className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="flex min-h-[52px] min-w-[52px] flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 px-3 text-xs font-bold active:bg-white/20 transition-colors"
          >
            <Globe className="h-5 w-5" />
            {lang === 'fr' ? 'العربية' : 'Français'}
          </button>
        </div>
      </div>

      {!activated && !expired && (
        <div className="mx-auto max-w-lg px-4 pb-2 pt-1">
          <button
            type="button"
            onClick={onTestLock}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white/10 py-1 text-xs font-semibold text-orange-300 active:bg-white/20"
          >
            <Lock className="h-3.5 w-3.5" />
            {t('trial')} · {fmtRemaining(msLeft, lang)} {t('trialLeft')} · {t('testLock')}
          </button>
        </div>
      )}
      {activated && (
        <div className="mx-auto max-w-lg px-4 pb-2 pt-1">
          <div className="rounded-full bg-green-500/20 py-1 text-center text-xs font-semibold text-green-300">
            {t('activated')}
          </div>
        </div>
      )}
    </header>
  );
}
