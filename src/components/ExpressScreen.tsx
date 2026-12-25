import { useState } from 'react';
import { Coffee, Rocket, ShoppingBag, Store } from 'lucide-react';
import { Modal, Field, BigButton, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { FixedCharges, Lang } from '@/lib/types';
import { parseAmount } from '@/lib/format';
import type { AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  open: boolean;
  onClose: () => void;
  actions: AppActions;
}

type Pack = 'cafe' | 'resto' | 'boutique';

export function ExpressScreen({ t, lang, open, onClose, actions }: Props) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [teamText, setTeamText] = useState('');
  const [rent, setRent] = useState('');
  const [salaries, setSalaries] = useState('');
  const [steg, setSteg] = useState('');
  const [sonede, setSonede] = useState('');
  const [done, setDone] = useState(false);

  const packs: { id: Pack; label: string; Icon: typeof Coffee }[] = [
    { id: 'cafe', label: t('packCafe'), Icon: Coffee },
    { id: 'resto', label: t('packResto'), Icon: ShoppingBag },
    { id: 'boutique', label: t('packBoutique'), Icon: Store },
  ];

  const finish = () => {
    if (!pack) return;
    const team = teamText
      .split('\n')
      .map((n) => n.trim())
      .filter(Boolean)
      .map((name, i) => ({ name, shift: (i % 2 === 0 ? 'matin' : 'soir') as 'matin' | 'soir' }));
    const charges: FixedCharges = {
      employees: team.length,
      salaries: Math.max(0, parseAmount(salaries) || 0),
      rent: Math.max(0, parseAmount(rent) || 0),
      steg: Math.max(0, parseAmount(steg) || 0),
      sonede: Math.max(0, parseAmount(sonede) || 0),
    };
    actions.applyPack(pack, team, charges);
    setDone(true);
    setTimeout(() => {
      setDone(false);
      setPack(null);
      setTeamText('');
      setRent('');
      setSalaries('');
      setSteg('');
      setSonede('');
      onClose();
    }, 1600);
  };

  return (
    <Modal open={open} title={t('expressTitle')} onClose={onClose}>
      {done ? (
        <div className="py-10 text-center">
          <Rocket className="mx-auto h-16 w-16 text-green" />
          <p className="mt-4 text-2xl font-extrabold text-navy">{t('expressDone')}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Step 1 */}
          <div>
            <h3 className="mb-2 text-lg font-extrabold text-navy">{t('expressStep1')}</h3>
            <p className="mb-2 text-sm font-semibold text-slate-500">{t('expressChoose')}</p>
            <div className="space-y-2">
              {packs.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPack(id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-4 text-start text-lg font-extrabold transition-colors ${
                    pack === id
                      ? 'border-navy bg-navy/10 text-navy'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <Icon className="h-7 w-7" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2 */}
          <div>
            <h3 className="mb-2 text-lg font-extrabold text-navy">{t('expressStep2')}</h3>
            <label className="block">
              <span className="mb-1 block text-base font-bold text-navy">{t('employeeName')}</span>
              <textarea
                value={teamText}
                onChange={(e) => setTeamText(e.target.value)}
                rows={3}
                placeholder={'Mohamed\nSalma'}
                className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-lg font-bold text-navy placeholder:text-slate-300 focus:border-navy focus:outline-none"
              />
              <span className="mt-1 block text-xs font-semibold text-slate-400">{t('quickTeamHint')}</span>
            </label>
            <div className="mt-2 space-y-2">
              <PickOption selected={false} onClick={() => {}}>
                {t('shiftMatin')} / {t('shiftSoir')}
              </PickOption>
            </div>
          </div>

          {/* Step 3 */}
          <div>
            <h3 className="mb-2 text-lg font-extrabold text-navy">{t('expressStep3')}</h3>
            <div className="space-y-3">
              <Field label={t('rent')} value={rent} onChange={setRent} type="number" />
              <Field label={t('salaries')} value={salaries} onChange={setSalaries} type="number" />
              <Field label={t('steg')} value={steg} onChange={setSteg} type="number" />
              <Field label={t('sonede')} value={sonede} onChange={setSonede} type="number" />
            </div>
          </div>

          <p className="text-sm font-semibold text-slate-500">{t('demoDataHint')}</p>
          <BigButton label={t('expressFinish')} variant="green" onClick={finish} disabled={!pack} />
        </div>
      )}
      <span className="hidden">{lang === 'ar' ? 'ع' : 'f'}</span>
    </Modal>
  );
}
