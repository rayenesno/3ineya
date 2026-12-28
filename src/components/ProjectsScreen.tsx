import { useMemo, useState } from 'react';
import { CheckSquare, FileText, Plus, Send, Square, Trash2 } from 'lucide-react';
import { Modal, Field, BigButton } from './Modal';
import type { T } from '@/lib/i18n';
import type { AppState, Lang, Project } from '@/lib/types';
import { money, parseAmount } from '@/lib/format';
import { totalsFor, type AppActions } from '@/lib/store';
import { buildExportHtml, downloadHtml, printHtml } from '@/lib/exporter';

function makeState(projects: Project[], lang: Lang): AppState {
  return {
    lang,
    projects,
    trialStart: 0,
    activated: true,
    shop: null,
    vitrine: { t0: [], t1: [], t0At: null, t1At: null },
    stockRoom: { t0: [], t1: [], t0At: null, t1At: null },
    supplierPrices: [],
    dayGains: [],
    fixedCharges: { employees: 0, salaries: 0, rent: 0, steg: 0, sonede: 0 },
    movements: [],
    employees: [],
    clients: [],
    stock: [],
    menuItems: [],
    stockLog: [],
    control: [],
    fridgeRefs: [],
    fridgePhotos: [],
    fridgeResults: [],
    history: [],
    geminiKey: '',
    dismissed: [],
  };
}

interface Props {
  t: T;
  lang: Lang;
  projects: Project[];
  txns: AppState['movements'];
  actions: AppActions;
}

export function ProjectsScreen({ t, lang, projects, txns, actions }: Props) {
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [active, setActive] = useState<Project | null>(null);
  const [stepLabel, setStepLabel] = useState('');
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferAmt, setTransferAmt] = useState('');
  const [transferError, setTransferError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [nameError, setNameError] = useState('');

  const totals = useMemo(() => totalsFor(txns, 0), [txns]); // drawer used for transfer validation
  const totalBudget = projects.reduce((a, p) => a + p.budget, 0);
  const totalSpent = projects.reduce((a, p) => a + p.transferred, 0);

  const submitProject = () => {
    const b = parseAmount(budget);
    if (!name.trim() || !Number.isFinite(b) || b <= 0) {
      setNameError(t('invalidAmount'));
      return;
    }
    actions.addProject(name.trim(), b);
    setName('');
    setBudget('');
    setNameError('');
    setNewOpen(false);
  };

  const doTransfer = () => {
    const v = parseAmount(transferAmt);
    if (!active) return;
    if (!Number.isFinite(v) || v <= 0) {
      setTransferError(t('invalidAmount'));
      return;
    }
    if (v > totals.drawer) {
      setTransferError(t('cashWarning'));
      return;
    }
    actions.transferToProject(active.id, v, t('transferred') + ' — ' + active.name);
    setTransferAmt('');
    setTransferError('');
    setTransferOpen(false);
  };

  const exportAllHtml = buildExportHtml(makeState(projects, lang), t);

  void txns;
  return (
    <div className="space-y-4 px-4 pt-4">
      {/* Totals */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-navy p-4 text-center text-white shadow-sm">
          <div className="text-xs font-bold text-white/75">{t('totalBudget')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totalBudget, lang)}</div>
        </div>
        <div className="rounded-2xl bg-orange p-4 text-center text-white shadow-sm">
          <div className="text-xs font-bold text-white/85">{t('totalSpent')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totalSpent, lang)}</div>
        </div>
        <div className="rounded-2xl bg-green p-4 text-center text-white shadow-sm">
          <div className="text-xs font-bold text-white/85">{t('totalLeft')}</div>
          <div className="mt-1 text-xl font-extrabold">{money(totalBudget - totalSpent, lang)}</div>
        </div>
      </div>

      <BigButton label={`+ ${t('newProject')}`} variant="primary" onClick={() => setNewOpen(true)} />

      {projects.length === 0 && (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center text-lg font-bold text-slate-400">
          {t('noProjects')}
        </div>
      )}

      {/* Project cards */}
      {projects.map((p) => {
        const done = p.steps.filter((s) => s.done).length;
        const pct = p.steps.length ? Math.round((done / p.steps.length) * 100) : 0;
        const left = p.budget - p.transferred;
        return (
          <div key={p.id} className="rounded-3xl bg-white p-5 shadow-md border border-slate-100">
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                className="min-w-0 text-start"
                onClick={() => setActive(p)}
              >
                <div className="truncate text-xl font-extrabold text-navy">{p.name}</div>
                <div className="mt-1 text-base font-bold text-slate-500">
                  {t('budgetLeft')} : <span className="text-green">{money(left, lang)}</span>
                </div>
              </button>
              <button
                type="button"
                aria-label={t('delete')}
                onClick={() => {
                  if (window.confirm(t('deleteConfirm'))) actions.deleteProject(p.id);
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-50 text-red active:bg-red-100"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </div>

            {/* Budget bars */}
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-sm font-bold text-slate-500">
                <span>{t('budget')}</span>
                <span>{money(p.budget, lang)}</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-navy transition-all"
                  style={{ width: `${p.budget ? Math.min(100, (p.transferred / p.budget) * 100) : 0}%` }}
                />
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-500">
                <span>{t('budgetSpent')}</span>
                <span>{money(p.transferred, lang)}</span>
              </div>
            </div>

            {/* Steps */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm font-bold text-navy">
                <span>{t('keySteps')}</span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-green transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <ul className="mt-2 space-y-1.5">
                {p.steps.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => actions.toggleStep(p.id, s.id)}
                      className="flex w-full items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-start text-base font-bold text-navy active:bg-slate-100"
                    >
                      {s.done ? (
                        <CheckSquare className="h-5 w-5 shrink-0 text-green" />
                      ) : (
                        <Square className="h-5 w-5 shrink-0 text-slate-300" />
                      )}
                      <span className={s.done ? 'line-through text-slate-400' : ''}>{s.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActive(p)}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-navy px-3 text-base font-extrabold text-white active:bg-navy/85"
              >
                <Plus className="h-5 w-5" />
                {t('addStep')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActive(p);
                  setTransferAmt('');
                  setTransferError('');
                  setTransferOpen(true);
                }}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-green px-3 text-center text-base font-extrabold text-white active:bg-green/85"
              >
                <Send className="h-5 w-5" />
                {t('transferMoney')}
              </button>
            </div>
          </div>
        );
      })}

      {/* New project modal */}
      <Modal open={newOpen} title={t('newProject')} onClose={() => setNewOpen(false)}>
        <div className="space-y-4">
          <Field label={t('projectName')} value={name} onChange={setName} placeholder={t('namePlaceholder')} />
          <Field label={t('budget')} value={budget} onChange={setBudget} type="number" placeholder={t('budgetPlaceholder')} />
          {nameError && <p className="text-base font-bold text-red">{nameError}</p>}
          <div className="grid grid-cols-2 gap-3">
            <BigButton label={t('cancel')} variant="ghost" onClick={() => setNewOpen(false)} />
            <BigButton label={t('newProject')} variant="green" onClick={submitProject} />
          </div>
        </div>
      </Modal>

      {/* Project detail modal (steps + export) */}
      <Modal open={!!active && !transferOpen} title={active?.name ?? ''} onClose={() => setActive(null)}>
        {active && (
          <div className="space-y-4">
            <Field
              label={t('addStep')}
              value={stepLabel}
              onChange={setStepLabel}
              placeholder={t('stepPlaceholder')}
            />
            <BigButton
              label={`+ ${t('addStep')}`}
              variant="primary"
              onClick={() => {
                if (!stepLabel.trim()) return;
                actions.addStep(active.id, stepLabel.trim());
                setStepLabel('');
              }}
            />
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-base font-extrabold text-navy">{t('exportTitle')}</div>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-600" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                {buildExportHtml(makeState([active], lang), t).replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim()}
              </pre>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <BigButton
                  label={t('download')}
                  variant="ghost"
                  onClick={() => downloadHtml(buildExportHtml(makeState([active], lang), t), '3ineya-comptable.html')}
                />
                <BigButton
                  label={t('print')}
                  variant="primary"
                  onClick={() => {
                    const ok = printHtml(buildExportHtml(makeState([active], lang), t));
                    if (!ok) downloadHtml(buildExportHtml(makeState([active], lang), t), '3ineya-comptable.html');
                  }}
                />
              </div>
            </div>
            <BigButton
              label={t('transferMoney')}
              variant="green"
              onClick={() => {
                setTransferAmt('');
                setTransferError('');
                setTransferOpen(true);
              }}
            />
            <BigButton label={t('close')} variant="ghost" onClick={() => setActive(null)} />
          </div>
        )}
      </Modal>

      {/* Transfer modal */}
      <Modal open={transferOpen} title={t('transferTitle')} onClose={() => setTransferOpen(false)}>
        {active && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
              {t('drawer')} : {money(totals.drawer, lang)}
            </div>
            <Field label={t('transferAmount')} value={transferAmt} onChange={setTransferAmt} type="number" placeholder="0.000" />
            {transferError && <p className="text-base font-bold text-red">{transferError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <BigButton label={t('cancel')} variant="ghost" onClick={() => setTransferOpen(false)} />
              <BigButton label={t('doTransfer')} variant="green" onClick={doTransfer} />
            </div>
          </div>
        )}
      </Modal>

      {/* Export all modal */}
      <Modal open={exportOpen} title={t('exportTitle')} onClose={() => setExportOpen(false)}>
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-50 p-4 text-base font-bold text-navy">
            {t('exportPreview')}
          </div>          <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-sm text-slate-600" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {exportAllHtml.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim()}
          </pre>
            <BigButton label={t('download')} variant="ghost" onClick={() => downloadHtml(exportAllHtml, '3ineya-comptable.html')} />
            <BigButton
              label={t('print')}
              variant="primary"
              onClick={() => {
                const ok = printHtml(exportAllHtml);
                if (!ok) downloadHtml(exportAllHtml, '3ineya-comptable.html');
              }}
            />
          </div>
      </Modal>

      {/* Floating export-all button */}
      {projects.length > 0 && (
        <div className="sticky bottom-24 z-20 mx-auto w-fit">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="flex items-center gap-2 rounded-full bg-navy px-6 py-4 text-lg font-extrabold text-white shadow-lg active:scale-95 transition-transform"
          >
            <FileText className="h-6 w-6 text-green-400" />
            {t('exportAccountant')}
          </button>
        </div>
      )}
    </div>
  );
}
