import { useState } from 'react';
import { Coffee, Rocket, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { FixedCharges, Lang, Shift } from '@/lib/types';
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

interface TeamRow {
  name: string;
  shift: Shift;
  restDay: string;
  salary: number;
}

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export function ExpressScreen({ t, lang, open, onClose, actions }: Props) {
  const [pack, setPack] = useState<Pack | null>(null);
  const [team, setTeam] = useState<TeamRow[]>([]);
  const [rent, setRent] = useState('');
  const [steg, setSteg] = useState('');
  const [sonede, setSonede] = useState('');
  const [done, setDone] = useState(false);

  const packs: { id: Pack; label: string; Icon: typeof Coffee }[] = [
    { id: 'cafe', label: t('packCafe'), Icon: Coffee },
    { id: 'resto', label: t('packResto'), Icon: ShoppingBag },
    { id: 'boutique', label: t('packBoutique'), Icon: Store },
  ];

  const totalSalaries = team.reduce((a, e) => a + (e.salary || 0), 0);

  const addRow = () => setTeam((rows) => [...rows, { name: '', shift: 'matin', restDay: '', salary: 0 }]);

  const patchRow = (idx: number, patch: Partial<TeamRow>) =>
    setTeam((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  const removeRow = (idx: number) => setTeam((rows) => rows.filter((_, i) => i !== idx));

  const finish = () => {
    if (!pack) return;
    const clean = team.filter((r) => r.name.trim());
    const charges: FixedCharges = {
      employees: clean.length,
      salaries: totalSalaries,
      rent: Math.max(0, parseAmount(rent) || 0),
      steg: Math.max(0, parseAmount(steg) || 0),
      sonede: Math.max(0, parseAmount(sonede) || 0),
    };
    actions.applyPack(
      pack,
      clean.map((r) => ({ ...r, name: r.name.trim() })),
      charges,
    );
    setDone(true);
    setTimeout(() => {
      setDone(false);
      setPack(null);
      setTeam([]);
      setRent('');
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

          {/* Step 2 — team table: Name / Shift / Rest day */}
          <div>
            <h3 className="mb-2 text-lg font-extrabold text-navy">{t('expressTeam')}</h3>
            {team.length === 0 ? (
              <p className="mb-2 text-sm font-semibold text-slate-400">{t('noEmployees')}</p>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-navy">
                      <th className="p-2 text-start font-extrabold">{t('employeeName')}</th>
                      <th className="p-2 text-start font-extrabold">
                        {t('shiftMatin')} / {t('shiftSoir')}
                      </th>
                      <th className="p-2 text-start font-extrabold">{t('restDay')}</th>
                      <th className="p-2 text-end font-extrabold">{t('employeeSalary')}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {team.map((row, idx) => (
                      <tr key={idx} className="border-t border-slate-100">
                        <td className="p-1.5">
                          <input
                            value={row.name}
                            onChange={(e) => patchRow(idx, { name: e.target.value })}
                            placeholder="Mohamed"
                            className="w-full min-w-[90px] rounded-lg border-2 border-slate-200 px-2 py-1.5 font-bold text-navy focus:border-navy focus:outline-none"
                          />
                        </td>
                        <td className="p-1.5">
                          <select
                            value={row.shift}
                            onChange={(e) => patchRow(idx, { shift: e.target.value as Shift })}
                            className="w-full min-w-[70px] rounded-lg border-2 border-slate-200 px-2 py-1.5 font-bold text-navy"
                          >
                            <option value="matin">{t('slotMatin')}</option>
                            <option value="soir">{t('slotSoir')}</option>
                          </select>
                        </td>
                        <td className="p-1.5">
                          <select
                            value={row.restDay}
                            onChange={(e) => patchRow(idx, { restDay: e.target.value })}
                            className="w-full min-w-[80px] rounded-lg border-2 border-slate-200 px-2 py-1.5 font-bold text-navy"
                          >
                            <option value="">—</option>
                            {DAYS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            inputMode="decimal"
                            value={row.salary || ''}
                            onChange={(e) => patchRow(idx, { salary: parseAmount(e.target.value) || 0 })}
                            placeholder="0"
                            className="w-full min-w-[70px] rounded-lg border-2 border-slate-200 px-2 py-1.5 text-end font-extrabold text-navy focus:border-navy focus:outline-none"
                          />
                        </td>
                        <td className="p-1.5">
                          <button
                            type="button"
                            aria-label={t('delete')}
                            onClick={() => removeRow(idx)}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50">
                      <td colSpan={3} className="p-2 text-end text-base font-extrabold text-navy">
                        {t('salariesTable')} :
                      </td>
                      <td className="p-2 text-end text-base font-extrabold text-green">
                        {totalSalaries.toFixed(3)} DT
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <button
              type="button"
              onClick={addRow}
              className="mt-2 w-full rounded-2xl border-2 border-dashed border-navy/30 bg-white py-3 text-base font-extrabold text-navy active:bg-slate-50"
            >
              + {t('addEmployee')}
            </button>
          </div>

          {/* Step 3 */}
          <div>
            <h3 className="mb-2 text-lg font-extrabold text-navy">{t('expressStep3')}</h3>
            <div className="space-y-3">
              <Field label={t('rent')} value={rent} onChange={setRent} type="number" />
              <Field
                label={`${t('salaries')} (auto)`}
                value={String(totalSalaries || '')}
                onChange={() => {}}
                type="number"
              />
              <Field label={t('steg')} value={steg} onChange={setSteg} type="number" />
              <Field label={t('sonede')} value={sonede} onChange={setSonede} type="number" />
            </div>
          </div>

          <p className="text-sm font-semibold text-slate-500">{t('demoDataHint')}</p>
          <BigButton
            label={t('expressFinish')}
            variant="green"
            onClick={finish}
            disabled={!pack || team.filter((r) => r.name.trim()).length === 0}
          />
        </div>
      )}
    </Modal>
  );
}

