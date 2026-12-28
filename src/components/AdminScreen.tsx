import { useMemo, useState } from 'react';
import { Copy, Download, KeyRound, MessageCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { Modal, BigButton, Field, PickOption } from './Modal';
import type { T } from '@/lib/i18n';
import type { AdminClient, AppState, Lang } from '@/lib/types';
import { activationCode, offerAmount, offerDays } from '@/lib/store';
import type { AppActions } from '@/lib/store';

type Offer = 'm3' | 'm6' | 'y1';
const OFFERS: Offer[] = ['m3', 'm6', 'y1'];

function downloadCsv(state: AppState, t: T) {
  const header = ['Nom', 'ID Local', 'Téléphone', 'Offre', 'Montant (DT)', 'Code', 'Activation', 'Expiration', 'Statut'];
  const rows = state.adminClients.map((c) => {
    const status = clientStatus(c);
    return [
      c.name,
      c.localId,
      c.phone,
      c.offer,
      String(c.amount),
      c.code,
      new Date(c.activatedAt).toLocaleDateString('fr-FR'),
      new Date(c.expiresAt).toLocaleDateString('fr-FR'),
      status,
    ].join(';');
  });
  const csv = '\uFEFF' + [header.join(';'), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `3ineya-clients-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  void t;
}

function clientStatus(c: AdminClient): 'active' | 'soon' | 'expired' {
  const now = Date.now();
  const days = (c.expiresAt - now) / (24 * 60 * 60 * 1000);
  if (days <= 0) return 'expired';
  if (days <= 7) return 'soon';
  return 'active';
}

export function AdminGate({
  t,
  open,
  onClose,
  onUnlocked,
  state,
}: {
  t: T;
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  state: AppState;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    if (code.trim().toUpperCase() === state.adminMasterCode.trim().toUpperCase()) {
      setCode('');
      setError('');
      onUnlocked();
    } else {
      setError(t('adminWrongMaster'));
    }
  };

  return (
    <Modal open={open} title={t('adminTitle')} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-2xl bg-navy/5 px-4 py-3 text-base font-bold text-navy">
          <ShieldCheck className="h-5 w-5 text-green" />
          {t('adminMasterPrompt')}
        </div>
        <Field label={t('adminMasterPrompt')} value={code} onChange={setCode} type="password" placeholder="••••••••" />
        {error && <p className="text-base font-bold text-red">{error}</p>}
        <BigButton label={t('confirm')} variant="green" onClick={submit} />
      </div>
    </Modal>
  );
}

export function AdminDashboard({
  t,
  lang,
  state,
  actions,
  onClose,
}: {
  t: T;
  lang: Lang;
  state: AppState;
  actions: AppActions;
  onClose: () => void;
}) {
  const [newCode, setNewCode] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientInfo, setClientInfo] = useState('');
  const [offer, setOffer] = useState<Offer>('m3');
  const [generated, setGenerated] = useState<string>('');
  const [masterOpen, setMasterOpen] = useState(false);

  const active = state.adminClients.filter((c) => clientStatus(c) !== 'expired');
  const revenue = state.adminClients.reduce((a, c) => a + c.amount, 0);
  const now = new Date();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).getTime();
  const renewals = state.adminClients.filter(
    (c) => clientStatus(c) !== 'expired' && c.expiresAt <= monthEnd,
  );

  const genCode = () => {
    const lid = clientId.trim().toUpperCase();
    if (!lid) return;
    setGenerated(activationCode(lid, offer, state.adminMasterCode));
  };

  const saveClient = () => {
    if (!generated || !clientInfo.trim()) return;
    const [name, ...rest] = clientInfo.split('/');
    const phone = (rest.join('/').match(/\d+/g) || ['']).join('');
    actions.addAdminClient({
      localId: clientId.trim().toUpperCase(),
      name: name.trim() || clientInfo.trim(),
      phone,
      offer,
      amount: offerAmount(offer),
      code: generated,
      activatedAt: Date.now(),
      expiresAt: Date.now() + offerDays(offer) * 24 * 60 * 60 * 1000,
    });
    setClientId('');
    setClientInfo('');
    setGenerated('');
  };

  const whatsappLink = (phone: string, text: string) =>
    `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

  void lang;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy">
            <ShieldCheck className="h-7 w-7 text-green" />
            {t('adminTitle')}
          </h1>
          <BigButton label={t('close')} variant="ghost" onClick={onClose} />
        </div>

        {/* 3 KPI */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-3xl bg-navy p-5 text-center text-white shadow-md">
            <div className="text-sm font-bold text-white/75">{t('adminTotalClients')}</div>
            <div className="mt-1 text-4xl font-extrabold">{active.length}</div>
          </div>
          <div className="rounded-3xl bg-green p-5 text-center text-white shadow-md">
            <div className="text-sm font-bold text-white/85">{t('adminRevenue')}</div>
            <div className="mt-1 text-4xl font-extrabold">{revenue}</div>
          </div>
          <div className="rounded-3xl bg-orange p-5 text-center text-white shadow-md">
            <div className="text-sm font-bold text-white/85">{t('adminRenewals')}</div>
            <div className="mt-1 text-4xl font-extrabold">{renewals.length}</div>
          </div>
        </div>

        {/* Generator */}
        <div className="mt-6 rounded-3xl bg-white p-5 shadow-md">
          <h2 className="text-lg font-extrabold text-navy">{t('adminGenerate')}</h2>
          <div className="mt-3 space-y-3">
            <Field label={t('adminClientId')} value={clientId} onChange={setClientId} placeholder="BAHIA-492" />
            <Field label={t('adminClientInfo')} value={clientInfo} onChange={setClientInfo} placeholder="Mohamed / 21620123456" />
            <div>
              <p className="mb-2 text-base font-bold text-navy">{t('adminOffer')}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {OFFERS.map((o) => (
                  <PickOption key={o} selected={offer === o} onClick={() => setOffer(o)}>
                    {o === 'm3' ? t('adminOffer3') : o === 'm6' ? t('adminOffer6') : t('adminOffer1y')}
                  </PickOption>
                ))}
              </div>
            </div>
            <BigButton label={t('adminGenCode')} variant="primary" onClick={genCode} disabled={!clientId.trim()} />
            {generated && (
              <div className="space-y-3 rounded-2xl bg-green/5 p-4 text-center">
                <div className="text-2xl font-extrabold tracking-widest text-navy">{generated}</div>
                <BigButton
                  label={t('adminSendWhatsapp')}
                  variant="green"
                  onClick={() => {
                    const digits = (clientInfo.match(/\d+/g) || ['']).join('');
                    window.open(whatsappLink(digits, generated), '_blank');
                  }}
                />
                <BigButton label={t('saveInApp')} variant="orange" onClick={saveClient} />
              </div>
            )}
          </div>
        </div>

        {/* Clients table */}
        <div className="mt-6 rounded-3xl bg-white p-5 shadow-md">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-navy">{t('adminClientsTable')}</h2>
            <button
              type="button"
              onClick={() => downloadCsv(state, t)}
              className="flex items-center gap-2 rounded-2xl bg-navy px-4 py-2 text-base font-extrabold text-white active:bg-navy/85"
            >
              <Download className="h-5 w-5" />
              {t('adminExportExcel')}
            </button>
          </div>
          {state.adminClients.length === 0 ? (
            <p className="mt-3 text-base font-bold text-slate-400">{t('adminNoClients')}</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="bg-slate-100 text-navy">
                    <th className="p-2 text-start font-extrabold">{t('adminClientInfo')}</th>
                    <th className="p-2 font-extrabold">ID</th>
                    <th className="p-2 font-extrabold">{t('adminOffer')}</th>
                    <th className="p-2 text-end font-extrabold">DT</th>
                    <th className="p-2 font-extrabold">{t('statusIn') === '' ? '' : 'Fin'}</th>
                    <th className="p-2 font-extrabold">Statut</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {state.adminClients.map((c) => {
                    const st = clientStatus(c);
                    return (
                      <tr key={c.id} className="border-t border-slate-100">
                        <td className="p-2 font-bold text-navy">{c.name}</td>
                        <td className="p-2 text-center font-mono text-xs">{c.localId}</td>
                        <td className="p-2 text-center">{c.offer}</td>
                        <td className="p-2 text-end font-extrabold text-green">{c.amount}</td>
                        <td className="p-2 text-center text-xs">{new Date(c.expiresAt).toLocaleDateString('fr-FR')}</td>
                        <td className="p-2 text-center">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-extrabold text-white ${
                              st === 'active' ? 'bg-green' : st === 'soon' ? 'bg-orange' : 'bg-red'
                            }`}
                          >
                            {st === 'active' ? t('adminStatusActive') : st === 'soon' ? t('adminStatusSoon') : t('adminStatusExpired')}
                          </span>
                        </td>
                        <td className="p-1.5">
                          <div className="flex items-center gap-1">
                            {st !== 'expired' && (
                              <a
                                href={whatsappLink(c.phone, `3ineya: renouvellement ${c.localId} — ${c.code}`)}
                                target="_blank"
                                rel="noreferrer"
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-green/10 text-green"
                                title={t('adminRemind')}
                              >
                                <MessageCircle className="h-4 w-4" />
                              </a>
                            )}
                            <button
                              type="button"
                              aria-label={t('delete')}
                              onClick={() => actions.deleteAdminClient(c.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Change master code */}
        <div className="mt-6 rounded-3xl bg-white p-5 shadow-md">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-navy">
              <KeyRound className="h-5 w-5 text-orange" />
              {t('adminChangeMaster')}
            </h2>
            <BigButton label={t('edit')} variant="ghost" onClick={() => setMasterOpen(true)} />
          </div>
          <p className="mt-2 font-mono text-sm text-slate-500">{state.adminMasterCode}</p>
        </div>
      </div>

      <Modal open={masterOpen} title={t('adminChangeMaster')} onClose={() => setMasterOpen(false)}>
        <div className="space-y-4">
          <Field label={t('adminChangeMaster')} value={newCode} onChange={setNewCode} placeholder="NOUVEAU-CODE" />
          <BigButton
            label={t('confirm')}
            variant="green"
            onClick={() => {
              if (newCode.trim()) {
                actions.setAdminMasterCode(newCode);
                setNewCode('');
                setMasterOpen(false);
              }
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
