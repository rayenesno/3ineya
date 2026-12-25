import { useState } from 'react';
import { KeyRound, Lock, RotateCcw, Coffee } from 'lucide-react';
import { BigButton, Field, Modal } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppActions } from '@/lib/store';

export function LockScreen({ t, actions }: { t: T; actions: AppActions }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (!actions.activate(code)) setError(t('wrongCode'));
    else setError('');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-navy px-6 text-white">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/10">
        <Lock className="h-12 w-12 text-orange" />
      </div>
      <h1 className="mt-6 text-center text-3xl font-extrabold">
        3ineya <span className="text-green-400">|</span> عينيّا
      </h1>
      <h2 className="mt-2 text-2xl font-extrabold text-orange">{t('lockedTitle')}</h2>
      <p className="mt-2 max-w-sm whitespace-pre-line text-center text-lg leading-relaxed text-white/80">
        {t('lockedText')}
      </p>

      <div className="mt-8 w-full max-w-sm space-y-4">
        <label className="block">
          <span className="mb-1 block text-base font-bold">{t('codeLabel')}</span>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="3INEYA2026"
            autoCapitalize="characters"
            className="w-full rounded-2xl border-2 border-white/25 bg-white/10 px-4 py-4 text-center text-2xl font-extrabold tracking-widest text-white placeholder:text-white/30 focus:border-green focus:outline-none"
          />
        </label>
        {error && (
          <p className="text-center text-base font-bold text-red-300" role="alert">
            {error}
          </p>
        )}
        <BigButton
          label={t('unlock')}
          variant="green"
          onClick={submit}
        />
      </div>
      <div className="mt-10 flex items-center gap-2 text-sm text-white/40">
        <KeyRound className="h-4 w-4" />
        {t('tagline')}
      </div>
    </div>
  );
}

interface SecretProps {
  t: T;
  open: boolean;
  onClose: () => void;
  actions: AppActions;
  onLoadDemo: () => void;
}

export function SecretMenu({ t, open, onClose, actions, onLoadDemo }: SecretProps) {
  return (
    <Modal open={open} title={t('secretTitle')} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-2xl bg-orange/10 px-4 py-3 text-base font-bold text-orange">
          <RotateCcw className="h-5 w-5" />
          {t('resetAll')}
        </div>
        <BigButton
          label={t('resetAll')}
          variant="orange"
          onClick={() => {
            if (window.confirm(t('resetConfirm'))) {
              actions.resetAll();
              onClose();
            }
          }}
        />
        <div className="flex items-center gap-2 rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
          <Coffee className="h-5 w-5" />
          {t('loadDemo')}
        </div>
        <BigButton
          label={t('loadDemo')}
          variant="primary"
          onClick={() => {
            onLoadDemo();
            onClose();
          }}
        />
      </div>
    </Modal>
  );
}
