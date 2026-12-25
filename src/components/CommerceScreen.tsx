import { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  BookOpenCheck,
  BadgeDollarSign,
  CalendarClock,
  Gift,
  Pencil,
  Plus,
  Settings2,
  ShoppingBasket,
  Trash2,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { Modal, Field, BigButton, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, FixedCharges, Lang, Movement, MovementKind } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { fixedDaily, dayMovements, totalsFor, realDayCash, type AppActions } from '@/lib/store';

interface Props {
  t: T;
  lang: Lang;
  state: AppState;
  charges: FixedCharges;
  actions: AppActions;
}

type Sheet =
  | { type: 'movement'; kind: MovementKind }
  | { type: 'charges' }
  | { type: 'employee' }
  | { type: 'editMovement'; id: string }
  | null;

export function CommerceScreen({ t, lang, state, charges, actions }: Props) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [qty, setQty] = useState('1');
  const [menuId, setMenuId] = useState('');
  const [employeeId, setEmployeeId] = useState('patron');
  const [clientId, setClientId] = useState('');
  const [newClientOpen, setNewClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [error, setError] = useState('');

  const [sal, setSal] = useState(String(charges.salaries || ''));
  const employeesSalariesSum = state.employees.reduce((a, e) => a + (e.salary || 0), 0);
  const [rent, setRent] = useState(String(charges.rent || ''));
  const [steg, setSteg] = useState(String(charges.steg || ''));
  const [sonede, setSonede] = useState(String(charges.sonede || ''));
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpShift, setNewEmpShift] = useState<'matin' | 'soir'>('matin');

  const fd = fixedDaily(charges);
  const totals = useMemo(() => totalsFor(state.movements, fd), [state.movements, fd]);
  const realCash = useMemo(() => realDayCash(state.movements), [state.movements]);
  const all = useMemo(() => [...state.movements].sort((a, b) => b.ts - a.ts), [state.movements]);

  const kindLabels: Record<MovementKind, string> = {
    sale: t('mSale'),
    purchase: t('mPurchase'),
    advance: t('mAdvance'),
    conso: t('mFree'),
    free: t('mFree'),
    kridi: t('mKridi'),
    repayment: t('mRepayment'),
    fixed: t('tabFixed'),
  };

  const openSheet = (s: Sheet) => {
    setError('');
    setAmount('');
    setNote('');
    setQty('1');
    setMenuId('');
    setEmployeeId('patron');
    setClientId(state.clients[0]?.id ?? '');
    setSheet(s);
  };

  const pickMenu = (id: string) => {
    setMenuId(id);
    const item = state.menuItems.find((m) => m.id === id);
    if (item) {
      setAmount(String(item.price));
      if (!note.trim()) setNote(item.name);
    }
  };

  const submitMovement = () => {
    if (!sheet || sheet.type !== 'movement') return;
    const kind = sheet.kind;
    let v = parseAmount(amount);
    if (kind === 'free') v = 0;
    else if (!Number.isFinite(v) || v <= 0) {
      setError(t('invalidAmount'));
      return;
    }
    if (kind === 'advance' && !employeeId) {
      setError(t('chooseEmployee'));
      return;
    }
    if (kind === 'kridi' && (!clientId || clientId === 'none')) {
      setError(t('chooseClient'));
      return;
    }
    const q = parseAmount(qty) || 1;
    const menuItem = state.menuItems.find((m) => m.id === menuId);
    const finalNote =
      kind === 'free' && menuItem
        ? note.trim() || menuItem.name
        : note.trim();
    actions.addMovement({
      kind,
      amount: v * (kind === 'sale' ? 1 : 1),
      note: kind === 'sale' && menuItem ? `${finalNote}${q > 1 ? ` x${q}` : ''}` : finalNote,
      employeeId: kind === 'advance' || kind === 'free' ? employeeId : undefined,
      clientId: kind === 'kridi' ? clientId : undefined,
      itemId: menuItem?.id,
      itemQty: q,
    });
    setSheet(null);
  };

  const submitEdit = () => {
    if (sheet?.type !== 'editMovement') return;
    const m = state.movements.find((x) => x.id === sheet.id);
    if (!m) return;
    const v = parseAmount(amount);
    if (!Number.isFinite(v) || v < 0) {
      setError(t('invalidAmount'));
      return;
    }
    actions.updateMovement(m.id, { amount: v, note: note.trim() });
    setSheet(null);
  };

  const submitNewClient = () => {
    if (!newClientName.trim()) return;
    const c = actions.addClient(newClientName.trim(), newClientPhone.trim());
    setClientId(c.id);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientOpen(false);
  };

  const saveCharges = () => {
    const sum = state.employees.reduce((a, e) => a + (e.salary || 0), 0);
    actions.saveCharges({
      employees: state.employees.length,
      salaries: sum > 0 ? sum : Math.max(0, parseAmount(sal) || 0),
      rent: Math.max(0, parseAmount(rent) || 0),
      steg: Math.max(0, parseAmount(steg) || 0),
      sonede: Math.max(0, parseAmount(sonede) || 0),
    });
    setSheet(null);
  };

  const addEmployee = () => {
    if (!newEmpName.trim()) return;
    actions.addEmployee(newEmpName.trim(), newEmpShift);
    setNewEmpName('');
    setSheet(null);
  };

  const quickButtons: { kind: MovementKind; label: string; Icon: typeof Plus; cls: string }[] = [
    { kind: 'sale', label: t('mSale'), Icon: Plus, cls: 'bg-green text-white' },
    { kind: 'purchase', label: t('mPurchase'), Icon: ShoppingBasket, cls: 'bg-orange text-white' },
    { kind: 'advance', label: t('mAdvance'), Icon: UserCheck, cls: 'bg-navy text-white' },
    { kind: 'free', label: t('mFree'), Icon: Gift, cls: 'bg-slate-200 text-navy' },
    { kind: 'kridi', label: t('mKridi'), Icon: BookOpenCheck, cls: 'bg-red text-white' },
  ];

  const people = [{ id: 'patron', name: t('patron') }, ...state.employees];

  return (
    <div className="space-y-4 px-4 pt-4">
      {/* Top cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-3xl bg-navy p-5 text-white shadow-md">
          <div className="flex items-center gap-2 text-sm font-bold text-white/80">
            <ArrowUpCircle className="h-5 w-5 text-green-400" />
            {t('salesToday')}
          </div>
          <div className="mt-2 text-3xl font-extrabold">{money(totals.sales, lang)}</div>
        </div>
        <div className="rounded-3xl bg-orange p-5 text-white shadow-md">
          <div className="flex items-center gap-2 text-sm font-bold text-white/85">
            <ArrowDownCircle className="h-5 w-5" />
            {t('expensesToday')}
          </div>
          <div className="mt-2 text-3xl font-extrabold">{money(totals.expenses, lang)}</div>
        </div>
        <div className={`rounded-3xl p-5 text-white shadow-md ${totals.net >= 0 ? 'bg-green' : 'bg-red'}`}>
          <div className="flex items-center gap-2 text-sm font-bold text-white/85">
            <BadgeDollarSign className="h-5 w-5" />
            {t('netProfit')}
          </div>
          <div className="mt-2 text-3xl font-extrabold">{money(totals.net, lang)}</div>
        </div>
      </div>

      {/* Bénéfice réel du jour — next to net profit card */}
      <div className="rounded-3xl border-2 border-green/50 bg-green/5 p-5">
        <div className="flex items-center gap-2 text-base font-extrabold text-navy">
          <Wallet className="h-6 w-6 text-green" />
          {t('realDayCash')}
        </div>
        <div className="mt-1 text-3xl font-extrabold text-green">{money(realCash, lang)}</div>
        <div className="mt-1 text-sm font-semibold text-slate-500">{t('realDayCashHint')}</div>
      </div>

      {/* Drawer box */}
      <div className="rounded-3xl border-2 border-navy/15 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-base font-extrabold text-navy">
          <Banknote className="h-6 w-6 text-green" />
          {t('drawer')}
        </div>
        <div className="mt-1 text-3xl font-extrabold text-green">{money(totals.drawer, lang)}</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-amber-50 p-3">
            <div className="text-xs font-bold text-orange">{t('advancesTotal')}</div>
            <div className="text-xl font-extrabold text-navy">{money(totals.advances, lang)}</div>
          </div>
          <div className="rounded-2xl bg-red-50 p-3">
            <div className="text-xs font-bold text-red">{t('kridiTotal')}</div>
            <div className="text-xl font-extrabold text-navy">{money(totals.kridi, lang)}</div>
          </div>
        </div>
      </div>

      {/* Movement buttons */}
      <div>
        <h2 className="mb-2 text-lg font-extrabold text-navy">{t('enteredInfo')}</h2>
        <div className="grid grid-cols-2 gap-3">
          {quickButtons.map(({ kind, label, Icon, cls }) => (
            <button
              key={kind}
              type="button"
              onClick={() => openSheet({ type: 'movement', kind })}
              className={`flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-3xl px-2 py-3 text-center text-base font-extrabold shadow-md active:scale-[0.98] transition-transform ${cls}`}
            >
              <Icon className="h-7 w-7" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Informations saisies (modifiables / supprimables) */}
      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-navy">
            <CalendarClock className="h-5 w-5" />
            {t('enteredInfo')}
          </h3>
          <span className="rounded-full bg-navy/10 px-3 py-1 text-sm font-bold text-navy">
            {t('today')} · {new Date().toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')}
          </span>
        </div>
        {all.length === 0 ? (
          <p className="mt-2 text-base font-bold text-slate-400">{t('noMovements')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {all.slice(0, 30).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-navy">
                    {kindLabels[m.kind]}
                    {m.note ? ` · ${m.note}` : ''}
                  </div>
                  <div className="text-sm font-semibold text-slate-500">
                    {new Date(m.ts).toLocaleDateString(lang === 'ar' ? 'ar-TN' : 'fr-FR')} ·{' '}
                    {new Date(m.ts).toLocaleTimeString(lang === 'ar' ? 'ar-TN' : 'fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    {m.employeeId
                      ? ` · ${m.employeeId === 'patron' ? t('patron') : state.employees.find((e) => e.id === m.employeeId)?.name ?? ''}`
                      : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span
                    className={`text-base font-extrabold ${
                      m.kind === 'sale' || m.kind === 'repayment'
                        ? 'text-green'
                        : m.amount > 0
                          ? 'text-red'
                          : 'text-slate-400'
                    }`}
                  >
                    {m.amount > 0 ? money(m.amount, lang) : '0 DT'}
                  </span>
                  <button
                    type="button"
                    aria-label={t('edit')}
                    onClick={() => {
                      setAmount(String(m.amount));
                      setNote(m.note);
                      setSheet({ type: 'editMovement', id: m.id });
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-navy"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('delete')}
                    onClick={() => actions.deleteMovement(m.id)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Team & advances */}
      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-navy">
            <Users className="h-5 w-5" />
            {t('teamTitle')}
          </h3>
          <button
            type="button"
            onClick={() => {
              setNewEmpName('');
              setNewEmpShift('matin');
              setSheet({ type: 'employee' });
            }}
            className="min-h-[48px] rounded-xl bg-navy px-4 py-2 text-base font-extrabold text-white"
          >
            + {t('addEmployee')}
          </button>
        </div>
        {state.employees.length === 0 ? (
          <p className="mt-2 text-base font-bold text-slate-400">{t('noEmployees')}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {state.employees.map((e) => {
              const adv = dayMovements(state.movements)
                .filter((m) => m.kind === 'advance' && m.employeeId === e.id)
                .reduce((a, m) => a + m.amount, 0);
              return (
                <li key={e.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-base font-bold text-navy">{e.name}</div>
                    <div className="text-sm font-semibold text-slate-500">
                      {e.shift === 'matin' ? t('shiftMatin') : t('shiftSoir')}
                      {e.restDay ? ` · ${t('restDay')}: ${e.restDay}` : ''}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-sm font-bold text-slate-500">{t('advancesUsed')}</div>
                    <div className="text-lg font-extrabold text-orange">{money(adv, lang)}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Fixed charges quick access */}
      <button
        type="button"
        onClick={() => {
          setSal(String(charges.salaries || ''));
          setRent(String(charges.rent || ''));
          setSteg(String(charges.steg || ''));
          setSonede(String(charges.sonede || ''));
          setSheet({ type: 'charges' });
        }}
        className="flex w-full items-center justify-between rounded-3xl border-2 border-dashed border-navy/25 bg-white px-5 py-4 text-start shadow-sm active:bg-slate-50"
      >
        <div>
          <div className="flex items-center gap-2 text-base font-extrabold text-navy">
            <Settings2 className="h-5 w-5 text-navy" />
            {t('fixedCharges')}
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-500">
            {t('dailyCost')} : <span className="font-extrabold text-navy">{money(fd, lang)}</span>
          </div>
        </div>
        <div className="rounded-xl bg-navy/10 px-3 py-2 text-base font-extrabold text-navy">
          {lang === 'ar' ? 'تعديل' : 'Modifier'}
        </div>
      </button>

      {/* Movement sheet */}
      <Modal
        open={!!sheet && (sheet.type === 'movement' || sheet.type === 'editMovement')}
        title={
          sheet?.type === 'editMovement'
            ? t('edit')
            : sheet?.type === 'movement'
              ? kindLabels[sheet.kind]
              : ''
        }
        onClose={() => setSheet(null)}
      >
        {sheet?.type === 'editMovement' && (
          <div className="space-y-4">
            <Field label={t('amount')} value={amount} onChange={setAmount} type="number" />
            <Field label={t('description')} value={note} onChange={setNote} />
            <BigButton label={t('save')} variant="green" onClick={submitEdit} />
          </div>
        )}
        {sheet?.type === 'movement' && (
          <div className="space-y-4">
            {sheet.kind === 'sale' && (
              <label className="block">
                <span className="mb-1 block text-base font-bold text-navy">{t('chooseItem')}</span>
                {state.menuItems.length === 0 ? (
                  <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-orange">{t('noMenuYet')}</p>
                ) : (
                  <select
                    value={menuId}
                    onChange={(e) => pickMenu(e.target.value)}
                    className="min-h-[56px] w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-lg font-bold text-navy"
                  >
                    <option value="">—</option>
                    {state.menuItems.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} · {money(i.price, lang)}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            )}
            {sheet.kind !== 'free' && (
              <Field label={t('amount')} value={amount} onChange={setAmount} type="number" placeholder="0.000" />
            )}
            {(sheet.kind === 'sale' || sheet.kind === 'free') && (
              <Field label={t('qty')} value={qty} onChange={setQty} type="number" />
            )}
            {(sheet.kind === 'advance' || sheet.kind === 'free') && (
              <label className="block">
                <span className="mb-1 block text-base font-bold text-navy">{t('chooseEmployee')}</span>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="min-h-[56px] w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-lg font-bold text-navy"
                >
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sheet.kind === 'kridi' && (
              <div className="space-y-2">
                <label className="block">
                  <span className="mb-1 block text-base font-bold text-navy">{t('chooseClient')}</span>
                  <select
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="min-h-[56px] w-full rounded-2xl border-2 border-slate-200 bg-white px-4 text-lg font-bold text-navy"
                  >
                    <option value="none">—</option>
                    {state.clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <BigButton label={t('newClient')} variant="ghost" onClick={() => setNewClientOpen(true)} />
              </div>
            )}
            <Field label={t('description')} value={note} onChange={setNote} placeholder={t('descPlaceholder')} />
            {error && <p className="text-base font-bold text-red">{error}</p>}
            <div className="grid grid-cols-2 gap-3">
              <BigButton label={t('cancel')} variant="ghost" onClick={() => setSheet(null)} />
              <BigButton label={t('save')} variant="green" onClick={submitMovement} />
            </div>
          </div>
        )}
      </Modal>

      {/* New client modal */}
      <Modal open={newClientOpen} title={t('newClient')} onClose={() => setNewClientOpen(false)}>
        <div className="space-y-4">
          <Field label={t('clientName')} value={newClientName} onChange={setNewClientName} />
          <Field label={t('clientPhone')} value={newClientPhone} onChange={setNewClientPhone} type="tel" placeholder="216..." />
          <BigButton label={t('save')} variant="green" onClick={submitNewClient} />
        </div>
      </Modal>

      {/* Charges sheet */}
      <Modal open={!!sheet && sheet.type === 'charges'} title={t('fixedCharges')} onClose={() => setSheet(null)}>
        <div className="space-y-4">
          {/* Salaries per employee */}
          {state.employees.length > 0 && (
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-base font-extrabold text-navy">{t('salariesTable')}</div>
              <ul className="mt-2 space-y-1.5">
                {state.employees.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-navy">{e.name}</span>
                    <input
                      type="number"
                      value={e.salary || ''}
                      placeholder="0"
                      onChange={(ev) => actions.updateEmployee(e.id, { salary: parseAmount(ev.target.value) || 0 })}
                      className="w-28 rounded-xl border-2 border-slate-200 px-3 py-2 text-lg font-extrabold text-navy focus:border-navy focus:outline-none"
                    />
                  </li>
                ))}
                <li className="flex items-center justify-between gap-2 border-t-2 border-slate-200 pt-2">
                  <span className="text-base font-extrabold text-navy">{t('salariesTable')}</span>
                  <span className="text-lg font-extrabold text-green">{money(employeesSalariesSum, lang)}</span>
                </li>
              </ul>
            </div>
          )}
          <Field label={t('salaries')} value={sal} onChange={setSal} type="number" />
          <Field label={t('rent')} value={rent} onChange={setRent} type="number" />
          <Field label={t('steg')} value={steg} onChange={setSteg} type="number" />
          <Field label={t('sonede')} value={sonede} onChange={setSonede} type="number" />
          <p className="text-xs font-semibold text-slate-400">{t('quarterlyHint')}</p>
          <div className="rounded-2xl bg-navy/5 px-4 py-3 text-center text-lg font-extrabold text-navy">
            {t('netProfit')}{' '}
            {((parseAmount(steg) || 0) === 0 && (parseAmount(sonede) || 0) === 0) && (
              <span className="block text-sm font-bold text-slate-500">{t('withoutUtilities')}</span>
            )}
            : {money(((parseAmount(sal) || 0) + (parseAmount(rent) || 0)) / 30, lang)} / {lang === 'ar' ? 'يوم' : 'jour'}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setSheet(null)} />
            <BigButton label={t('save')} variant="primary" onClick={saveCharges} />
          </div>
        </div>
      </Modal>

      {/* Add employee modal */}
      <Modal open={!!sheet && sheet.type === 'employee'} title={t('addEmployee')} onClose={() => setSheet(null)}>
        <div className="space-y-4">
          <Field label={t('employeeName')} value={newEmpName} onChange={setNewEmpName} />
          <div className="space-y-2">
            <PickOption selected={newEmpShift === 'matin'} onClick={() => setNewEmpShift('matin')}>
              {t('shiftMatin')}
            </PickOption>
            <PickOption selected={newEmpShift === 'soir'} onClick={() => setNewEmpShift('soir')}>
              {t('shiftSoir')}
            </PickOption>
          </div>
          <BigButton label={t('addEmployee')} variant="green" onClick={addEmployee} />
        </div>
      </Modal>
    </div>
  );
}
