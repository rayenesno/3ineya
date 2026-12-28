import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Rocket, ScanLine, Snowflake } from 'lucide-react';
import { Header } from '@/components/Header';
import { BottomNav, type Tab } from '@/components/BottomNav';
import { CommerceScreen } from '@/components/CommerceScreen';
import { StockScreen } from '@/components/StockScreen';
import { ProjectsScreen } from '@/components/ProjectsScreen';
import { ControlScreen, ReminderBanner } from '@/components/ControlScreen';
import { HistoryScreen } from '@/components/HistoryScreen';
import { ScanScreen } from '@/components/ScanScreen';
import { ExpressScreen } from '@/components/ExpressScreen';
import { FridgeControlScreen } from '@/components/FridgeControlScreen';
import { SettingsScreen } from '@/components/SettingsScreen';
import { LockScreen, SecretMenu } from '@/components/LockScreen';
import { WelcomeScreen, ShopLockBadge, ShopUnlockDialog } from '@/components/WelcomeScreen';
import { AdminGate, AdminDashboard } from '@/components/AdminScreen';
import { makeT } from '@/lib/i18n';
import { isTrialExpired, useApp } from '@/lib/store';
import { HISTORY_LIMIT } from '@/lib/constants';
import { downloadHistoryCsv } from '@/lib/historyExport';

export default function App() {
  const { state, actions } = useApp();
  const [tab, setTab] = useState<Tab>('commerce');
  const [secretOpen, setSecretOpen] = useState(false);
  const [adminGateOpen, setAdminGateOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [forceLock, setForceLock] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [expressOpen, setExpressOpen] = useState(false);
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const t = useMemo(() => makeT(state.lang), [state.lang]);
  const autoExported = useRef(false);

  const expired = isTrialExpired(state);
  const locked = (expired || forceLock) && !state.activated;
  const logoTaps = useRef<{ count: number; timer: number | null }>({ count: 0, timer: null });

  const handleLogoTap = () => {
    const taps = logoTaps.current;
    taps.count += 1;
    if (taps.timer) window.clearTimeout(taps.timer);
    if (taps.count >= 5) {
      taps.count = 0;
      setAdminGateOpen(true);
      return;
    }
    taps.timer = window.setTimeout(() => {
      taps.count = 0;
    }, 1500);
  };

  useEffect(() => {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = '3ineya | عينيّا';
  }, [state.lang]);

  // Auto-export + wipe when history memory is full
  useEffect(() => {
    if (state.history.length >= HISTORY_LIMIT && !autoExported.current) {
      autoExported.current = true;
      downloadHistoryCsv(state.history, t, state.lang);
      actions.clearHistory();
      setTimeout(() => {
        autoExported.current = false;
      }, 2000);
    }
  }, [state.history, state.lang, t, actions]);

  if (locked) {
    return (
      <div dir={state.lang === 'ar' ? 'rtl' : 'ltr'}>
        <LockScreen t={t} state={state} actions={actions} />
      </div>
    );
  }

  if (!state.shop) {
    return (
      <div dir={state.lang === 'ar' ? 'rtl' : 'ltr'}>
        <WelcomeScreen t={t} lang={state.lang} actions={actions} />
      </div>
    );
  }

  return (
    <div
      dir={state.lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-slate-50 pb-28 text-navy"
      style={{ fontFamily: "'Tajawal', system-ui, -apple-system, sans-serif" }}
    >
      <Header
        t={t}
        lang={state.lang}
        activated={state.activated}
        trialStart={state.trialStart}
        expired={expired}
        onToggleLang={() => actions.setLang(state.lang === 'fr' ? 'ar' : 'fr')}
        onLogoTap={handleLogoTap}
        onTestLock={() => setForceLock(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-lg">
        {tab === 'commerce' && (
          <>
            <div className="space-y-2 px-4 pt-4">
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                className="flex min-h-[80px] w-full items-center justify-center gap-3 rounded-3xl bg-navy-light px-4 text-xl font-extrabold text-white shadow-md active:scale-[0.98] transition-transform"
              >
                <Camera className="h-8 w-8 text-green-400" />
                {t('scanPhoto')}
              </button>
              <button
                type="button"
                onClick={() => setExpressOpen(true)}
                className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-green/50 bg-green/5 px-4 text-lg font-extrabold text-green active:bg-green/10"
              >
                <Rocket className="h-6 w-6" />
                {t('expressStart')}
              </button>
              <button
                type="button"
                onClick={() => setFridgeOpen(true)}
                className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-navy/30 bg-white px-4 text-lg font-extrabold text-navy active:bg-slate-50"
              >
                <Snowflake className="h-6 w-6" />
                {t('fridgeControl')}
              </button>
            </div>
            <ReminderBanner
              t={t}
              lang={state.lang}
              dismissed={state.dismissed}
              onDismiss={actions.dismissReminder}
            />
            <CommerceScreen t={t} lang={state.lang} state={state} charges={state.fixedCharges} actions={actions} />
            <div className="px-4 pt-4">
              <ControlScreen t={t} lang={state.lang} state={state} actions={actions} />
            </div>
          </>
        )}
        {tab === 'stock' && (
          <>
            <div className="px-4 pt-4">
              <button
                type="button"
                onClick={() => setScanOpen(true)}
                className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-3xl bg-navy-light px-4 text-lg font-extrabold text-white shadow-md active:scale-[0.98] transition-transform"
              >
                <ScanLine className="h-7 w-7 text-green-400" />
                {t('scanPhoto')}
              </button>
            </div>
            <StockScreen t={t} lang={state.lang} state={state} actions={actions} />
            <div className="px-4 pt-4">
              <button
                type="button"
                onClick={() => setFridgeOpen(true)}
                className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-navy/30 bg-white px-4 text-lg font-extrabold text-navy active:bg-slate-50"
              >
                <Snowflake className="h-6 w-6" />
                {t('fridgeControl')}
              </button>
            </div>
          </>
        )}
        {tab === 'projects' && (
          <ProjectsScreen
            t={t}
            lang={state.lang}
            projects={state.projects}
            txns={state.movements}
            actions={actions}
          />
        )}
        {tab === 'history' && (
          <HistoryScreen t={t} lang={state.lang} state={state} actions={actions} />
        )}
      </main>

      <BottomNav t={t} tab={tab} onChange={setTab} />

      <ScanScreen
        t={t}
        lang={state.lang}
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        geminiKey={state.geminiKey}
        actions={actions}
      />
      <ExpressScreen
        t={t}
        lang={state.lang}
        open={expressOpen}
        onClose={() => setExpressOpen(false)}
        actions={actions}
      />
      <FridgeControlScreen
        t={t}
        lang={state.lang}
        open={fridgeOpen}
        onClose={() => setFridgeOpen(false)}
        state={state}
        actions={actions}
      />
      <SettingsScreen
        t={t}
        lang={state.lang}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        geminiKey={state.geminiKey}
        actions={actions}
      />
      <SecretMenu
        t={t}
        open={secretOpen}
        onClose={() => setSecretOpen(false)}
        actions={actions}
        onLoadDemo={() => actions.loadDemo()}
      />
      <ShopUnlockDialog t={t} open={unlockOpen} onClose={() => setUnlockOpen(false)} actions={actions} />
      <AdminGate
        t={t}
        open={adminGateOpen}
        onClose={() => setAdminGateOpen(false)}
        onUnlocked={() => {
          setAdminGateOpen(false);
          setAdminOpen(true);
        }}
        state={state}
      />
      {adminOpen && (
        <AdminDashboard t={t} lang={state.lang} state={state} actions={actions} onClose={() => setAdminOpen(false)} />
      )}
    </div>
  );
}
