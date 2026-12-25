import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  open: boolean;
  onClose: () => void;
  geminiKey: string;
  actions: AppActions;
}

export function SettingsScreen({ t, open, onClose, geminiKey, actions }: Props) {
  const [keyInput, setKeyInput] = useState(geminiKey);
  const [saved, setSaved] = useState(false);

  const save = () => {
    actions.setGeminiKey(keyInput.trim());
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 900);
  };

  return (
    <Modal open={open} title={t('settingsTitle')} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-base font-extrabold text-navy">
          <KeyRound className="h-5 w-5 text-green" />
          {t('geminiKey')}
        </div>
        <Field
          label={t('geminiKey')}
          value={keyInput}
          onChange={setKeyInput}
          placeholder="AIza..."
          type="password"
        />
        <p className="text-sm font-semibold leading-relaxed text-slate-500">{t('geminiKeyHint')}</p>
        {saved && (
          <p className="rounded-2xl bg-green/10 px-4 py-3 text-center text-base font-extrabold text-green">
            {t('save')}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <BigButton label={t('cancel')} variant="ghost" onClick={onClose} />
          <BigButton label={t('saveKey')} variant="green" onClick={save} />
        </div>
      </div>
    </Modal>
  );
}
