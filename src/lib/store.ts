import { useEffect, useMemo, useState } from 'react';
import type {
  AppState,
  AdminClient,
  Client,
  ControlBox,
  ControlEntry,
  CountRow,
  DayGain,
  Employee,
  FixedCharges,
  FridgeItem,
  HistoryAction,
  HistoryEntry,
  Lang,
  MenuItem,
  Movement,
  Project,
  ScanRow,
  Shop,
  StockItem,
  StockLogStatus,
  StockModule,
  SupplierPrice,
  Totals,
} from './types';
import { TRIAL_MS, HISTORY_LIMIT, DEFAULT_GEMINI_KEY, DEFAULT_MASTER_CODE } from './constants';

const STORAGE_KEY = '3ineya_state_v3';

export function localId(shop: { name: string; city: string }): string {
  const base = shop.name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'LOCAL';
  let hash = 0;
  const s = (shop.name + '|' + shop.city).trim().toUpperCase();
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 100000;
  }
  return `${base}-${String(hash).padStart(5, '0')}`;
}

// Deterministic activation code bound to a local ID and an offer duration.
export function activationCode(localIdStr: string, offer: 'm3' | 'm6' | 'y1', master: string): string {
  const days = offer === 'm3' ? 90 : offer === 'y1' ? 365 : 180;
  let h = 7;
  const seed = localIdStr.trim().toUpperCase() + '#' + days + '#' + master.trim().toUpperCase();
  for (let i = 0; i < seed.length; i++) h = (h * 33 + seed.charCodeAt(i)) >>> 0;
  const raw = h.toString(36).toUpperCase().padStart(6, '0').slice(-6);
  return `3IN-${raw}-${days}`;
}

export function offerDays(offer: 'm3' | 'm6' | 'y1'): number {
  return offer === 'm3' ? 90 : offer === 'm6' ? 180 : 365;
}

export function offerAmount(offer: 'm3' | 'm6' | 'y1'): number {
  return offer === 'm3' ? 195 : offer === 'm6' ? 390 : 780;
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function defaultState(): AppState {
  return {
    lang: 'fr',
    trialStart: Date.now(),
    activated: false,
    adminMasterCode: DEFAULT_MASTER_CODE,
    adminClients: [],
    adminExpiresAt: 0,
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
    projects: [],
    history: [],
    geminiKey: DEFAULT_GEMINI_KEY,
    dismissed: [],
  };
}

function entry(action: HistoryAction, details: string): HistoryEntry {
  return { id: uid(), ts: Date.now(), action, details };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      return { ...defaultState(), ...parsed };
    }
  } catch {
    // corrupted storage -> fresh start
  }
  return defaultState();
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function dayMovements(movements: Movement[], ts = Date.now()): Movement[] {
  const key = dayKey(ts);
  return movements.filter((m) => dayKey(m.ts) === key);
}

export function fixedDaily(c: FixedCharges): number {
  return (c.salaries + c.rent) / 30 + (c.steg + c.sonede) / 90;
}

export function totalsFor(movements: Movement[], fd: number): Totals {
  const today = dayMovements(movements);
  let sales = 0;
  let expenses = 0;
  let drawer = 0;
  let advances = 0;
  let kridi = 0;
  for (const m of today) {
    switch (m.kind) {
      case 'sale':
        sales += m.amount;
        if (m.note !== '__unpaid__') drawer += m.amount;
        break;
      case 'purchase':
        expenses += m.amount;
        drawer -= m.amount;
        break;
      case 'advance':
        advances += m.amount;
        drawer -= m.amount;
        break;
      case 'repayment':
        drawer += m.amount;
        break;
      case 'fixed':
        expenses += m.amount;
        break;
      default:
        break;
    }
    if (m.kind === 'kridi') kridi += m.amount;
  }
  return { sales, expenses, drawer, advances, kridi, net: sales - expenses - fd };
}

// Real cash expected at end of day: sales collected + repayments - purchases - advances
export function realDayCash(movements: Movement[]): number {
  const today = dayMovements(movements);
  return today.reduce((acc, m) => {
    if (m.kind === 'sale' && m.note !== '__unpaid__') return acc + m.amount;
    if (m.kind === 'repayment') return acc + m.amount;
    if (m.kind === 'purchase' || m.kind === 'advance') return acc - m.amount;
    return acc;
  }, 0);
}

export function expectedDrawer(movements: Movement[], untilTs: number): number {
  const today = dayMovements(movements).filter((m) => m.ts <= untilTs);
  return today.reduce(
    (acc, m) =>
      acc +
      (m.kind === 'sale' && m.note !== '__unpaid__'
        ? m.amount
        : m.kind === 'repayment'
          ? m.amount
          : m.kind === 'purchase' || m.kind === 'advance'
            ? -m.amount
            : 0),
    0,
  );
}

export function currentShift(d = new Date()): 'matin' | 'soir' {
  return d.getHours() < 14 ? 'matin' : 'soir';
}

export function shiftEmployee(employees: Employee[], shift: 'matin' | 'soir'): Employee | undefined {
  return employees.find((e) => e.shift === shift);
}

export function lowStockItems(stock: StockItem[]): StockItem[] {
  return stock.filter((i) => i.local + i.home + i.open < i.min);
}

export function portionsLeft(item: StockItem): number {
  return Math.round((item.local + item.home + item.ordered + item.open) * item.portionsPerUnit);
}

export function isTrialExpired(state: AppState): boolean {
  if (state.activated && state.adminExpiresAt > 0 && Date.now() > state.adminExpiresAt) return true;
  return !state.activated && Date.now() - state.trialStart >= TRIAL_MS;
}

export function useApp() {
  const [state, setState] = useState<AppState>(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or unavailable: app keeps working in memory
    }
  }, [state]);

  const actions = useMemo(
    () => ({
      setLang: (lang: Lang) => setState((s) => ({ ...s, lang })),
      activate: (code: string): boolean => {
        const c = code.trim().toUpperCase();
        let ok = false;
        setState((s) => {
          if (c === s.adminMasterCode.trim().toUpperCase()) {
            ok = true;
            return { ...s, activated: true };
          }
          if (s.shop) {
            const lid = localId(s.shop);
            for (const offer of ['m3', 'm6', 'y1'] as const) {
              if (activationCode(lid, offer, s.adminMasterCode) === c) {
                ok = true;
                const days = offerDays(offer);
                return {
                  ...s,
                  activated: true,
                  adminExpiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
                };
              }
            }
          }
          return s;
        });
        return ok;
      },
      resetAll: () => {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore
        }
        setState(defaultState());
      },
      logAction: (action: HistoryAction, details: string) =>
        setState((s) => ({ ...s, history: [...s.history, entry(action, details)] })),
      clearHistory: () => setState((s) => ({ ...s, history: [] })),
      setGeminiKey: (geminiKey: string) => setState((s) => ({ ...s, geminiKey })),
      dismissReminder: (key: string) => setState((s) => ({ ...s, dismissed: [...s.dismissed, key] })),

      // ---- Shop (verrouillé après création) ----
      setupShop: (shop: Shop) => setState((s) => ({ ...s, shop })),
      unlockShopEdit: (code: string): boolean => {
        let ok = false;
        setState((s) => {
          if (code.trim().toUpperCase() === s.adminMasterCode.trim().toUpperCase()) {
            ok = true;
            return { ...s, shop: null };
          }
          return s;
        });
        return ok;
      },

      // ---- Espace Fondateur (admin) ----
      setAdminMasterCode: (code: string) =>
        setState((s) => ({ ...s, adminMasterCode: code.trim().toUpperCase() })),
      addAdminClient: (c: Omit<AdminClient, 'id'>) =>
        setState((s) => ({ ...s, adminClients: [...s.adminClients, { ...c, id: uid() }] })),
      deleteAdminClient: (id: string) =>
        setState((s) => ({ ...s, adminClients: s.adminClients.filter((c) => c.id !== id) })),

      // ---- Modules Vitrine & Stock (T0 / T1 / Final) ----
      saveModuleT0: (module: 'vitrine' | 'stockRoom', rows: CountRow[]) =>
        setState((s) => ({
          ...s,
          [module]: { ...s[module], t0: rows, t0At: Date.now() },
          history: [...s.history, entry('photoOk', `${module} T0: ${rows.length} lignes`)],
        })),
      saveModuleT1: (module: 'vitrine' | 'stockRoom', rows: CountRow[]) =>
        setState((s) => ({
          ...s,
          [module]: { ...s[module], t1: rows, t1At: Date.now() },
          history: [...s.history, entry('photoOk', `${module} T1: ${rows.length} lignes`)],
        })),
      promoteT1ToT0: (module: 'vitrine' | 'stockRoom') =>
        setState((s) => ({
          ...s,
          [module]: { t0: s[module].t1, t1: [], t0At: s[module].t1At, t1At: null },
          history: [...s.history, entry('photoOk', `${module}: T1 -> nouveau T0`)],
        })),
      applyArrival: (module: 'stockRoom', additions: CountRow[]) =>
        setState((s) => {
          const merged = [...s.stockRoom.t0];
          for (const a of additions) {
            const idx = merged.findIndex((r) => r.name.toLowerCase() === a.name.toLowerCase());
            if (idx >= 0)
              merged[idx] = {
                ...merged[idx],
                qty: merged[idx].qty + a.qty,
                price: a.price > 0 ? a.price : merged[idx].price,
              };
            else merged.push({ ...a, id: uid() });
          }
          return {
            ...s,
            stockRoom: { ...s.stockRoom, t0: merged, t0At: Date.now() },
            history: [...s.history, entry('stockMove', `Arrivée fournisseur: ${additions.length} lignes`)],
          };
        }),
      applyCasse: (module: 'vitrine' | 'stockRoom', rowId: string, qty: number) =>
        setState((s) => ({
          ...s,
          [module]: {
            ...s[module],
            t0: s[module].t0.map((r) => (r.id === rowId ? { ...r, qty: Math.max(0, r.qty - qty) } : r)),
          },
          history: [...s.history, entry('stockMove', `Casse ${module}: -${qty}`)],
        })),

      // ---- Gain net & fournisseur ----
      rememberSupplierPrice: (name: string, price: number) =>
        setState((s) => ({
          ...s,
          supplierPrices: [
            ...s.supplierPrices.filter((p) => p.name.toLowerCase() !== name.toLowerCase()),
            { name, price },
          ],
        })),
      saveDayGain: (date: string, gain: number, expenses: number) =>
        setState((s) => ({
          ...s,
          dayGains: [
            ...s.dayGains.filter((g) => g.date !== date),
            { id: uid(), date, gain, expenses },
          ],
        })),

      // ---- Sauvegarde / restauration ----
      exportBackup: (): string => JSON.stringify(state),
      importBackup: (raw: string): boolean => {
        try {
          const parsed = JSON.parse(raw) as AppState;
          if (!parsed || typeof parsed !== 'object' || !('movements' in parsed)) return false;
          setState({ ...defaultState(), ...parsed });
          return true;
        } catch {
          return false;
        }
      },

      // ---- Movements (all editable / deletable) ----
      addMovement: (m: Omit<Movement, 'id' | 'ts'>) =>
        setState((s) => ({
          ...s,
          movements: [{ ...m, id: uid(), ts: Date.now() }, ...s.movements],
          history: [
            ...s.history,
            entry(m.kind, `${m.note || m.kind} · ${m.amount.toFixed(3)}`),
          ],
        })),
      updateMovement: (id: string, patch: Partial<Movement>) =>
        setState((s) => ({
          ...s,
          movements: s.movements.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        })),
      deleteMovement: (id: string) =>
        setState((s) => ({
          ...s,
          movements: s.movements.filter((m) => m.id !== id),
          history: [...s.history, entry('photoDel', `Mouvement supprime ${id}`)],
        })),

      // ---- Team ----
      addEmployee: (name: string, shift: Employee['shift']) =>
        setState((s) => ({
          ...s,
          employees: [
            ...s.employees,
            { id: uid(), name, shift, restDay: '', salary: 0 },
          ],
          history: [...s.history, entry('teamAdd', name)],
        })),
      updateEmployee: (id: string, patch: Partial<Employee>) =>
        setState((s) => ({
          ...s,
          employees: s.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        })),
      deleteEmployee: (id: string) =>
        setState((s) => ({ ...s, employees: s.employees.filter((e) => e.id !== id) })),

      // ---- Clients ----
      addClient: (name: string, phone: string): Client => {
        const c: Client = { id: uid(), name, phone };
        setState((s) => ({ ...s, clients: [...s.clients, c] }));
        return c;
      },

      // ---- Stock ----
      addStockItem: (item: Omit<StockItem, 'id'>) =>
        setState((s) => ({ ...s, stock: [...s.stock, { ...item, id: uid() }] })),
      updateStockItem: (id: string, patch: Partial<StockItem>) =>
        setState((s) => ({
          ...s,
          stock: s.stock.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),
      deleteStockItem: (id: string) =>
        setState((s) => ({ ...s, stock: s.stock.filter((i) => i.id !== id) })),
      addStockLog: (item: string, qty: number, status: StockLogStatus) =>
        setState((s) => ({
          ...s,
          stockLog: [{ id: uid(), ts: Date.now(), item, qty, status }, ...s.stockLog],
          history: [...s.history, entry('stockMove', `${item} · ${status} · ${qty}`)],
        })),
      updateStockLog: (id: string, patch: Partial<{ item: string; qty: number; status: StockLogStatus }>) =>
        setState((s) => ({
          ...s,
          stockLog: s.stockLog.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        })),
      deleteStockLog: (id: string) =>
        setState((s) => ({ ...s, stockLog: s.stockLog.filter((l) => l.id !== id) })),

      // ---- Control express (t0) ----
      addControlEntry: (box: ControlBox, amount: number, photo?: string, label?: string, qty?: number) =>
        setState((s) => ({
          ...s,
          control: [{ id: uid(), ts: Date.now(), box, amount, photo, label, qty }, ...s.control],
          history: [...s.history, entry('control', `${box} · ${amount.toFixed(3)}`)],
        })),
      updateControlEntry: (id: string, patch: Partial<ControlEntry>) =>
        setState((s) => ({
          ...s,
          control: s.control.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteControlEntry: (id: string) =>
        setState((s) => ({ ...s, control: s.control.filter((c) => c.id !== id) })),

      // ---- Contrôle Frigo ----
      addFridgeRef: (name: string, photo: string) =>
        setState((s) => ({
          ...s,
          fridgeRefs: [
            ...s.fridgeRefs,
            { id: uid(), name, photo, qty: 0, price: 0 } as FridgeItem,
          ],
        })),
      updateFridgeRef: (id: string, patch: Partial<FridgeItem>) =>
        setState((s) => ({
          ...s,
          fridgeRefs: s.fridgeRefs.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),
      deleteFridgeRef: (id: string) =>
        setState((s) => ({ ...s, fridgeRefs: s.fridgeRefs.filter((r) => r.id !== id) })),
      addFridgePhotos: (photos: string[]) =>
        setState((s) => ({ ...s, fridgePhotos: [...s.fridgePhotos, ...photos] })),
      deleteFridgePhoto: (index: number) =>
        setState((s) => ({
          ...s,
          fridgePhotos: s.fridgePhotos.filter((_, i) => i !== index),
        })),
      setFridgeResults: (results: FridgeItem[]) =>
        setState((s) => ({ ...s, fridgeResults: results })),

      // ---- Charges ----
      saveCharges: (fixedCharges: FixedCharges) => setState((s) => ({ ...s, fixedCharges })),

      // ---- Projects ----
      addProject: (name: string, budget: number) =>
        setState((s) => ({
          ...s,
          projects: [...s.projects, { id: uid(), name, budget, transferred: 0, steps: [] }],
        })),
      deleteProject: (id: string) =>
        setState((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) })),
      addStep: (projectId: string, label: string) =>
        setState((s) => ({
          ...s,
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, steps: [...p.steps, { id: uid(), label, done: false }] } : p,
          ),
        })),
      toggleStep: (projectId: string, stepId: string) =>
        setState((s) => ({
          ...s,
          projects: s.projects.map((p) =>
            p.id === projectId
              ? { ...p, steps: p.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done } : st)) }
              : p,
          ),
        })),
      transferToProject: (projectId: string, amount: number, note: string) =>
        setState((s) => ({
          ...s,
          movements: [{ id: uid(), kind: 'purchase', amount, note, ts: Date.now() }, ...s.movements],
          history: [...s.history, entry('stockMove', `Transfert caisse -> projet: ${amount}`)],
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, transferred: p.transferred + amount } : p,
          ),
        })),

      // ---- Scanner imports ----
      importMenuRows: (rows: ScanRow[]) =>
        setState((s) => ({
          ...s,
          menuItems: [
            ...s.menuItems,
            ...rows.map((r) => ({ id: uid(), name: r.name, price: r.price ?? 0 } as MenuItem)),
          ],
          history: [...s.history, entry('menuImport', `${rows.length} lignes`)],
        })),
      importCashierRows: (rows: ScanRow[]) =>
        setState((s) => ({
          ...s,
          movements: [
            ...rows.map(
              (r) =>
                ({ id: uid(), kind: 'sale', amount: r.price ?? r.qty, note: r.name, ts: Date.now() } as Movement),
            ),
            ...s.movements,
          ],
          history: [...s.history, entry('sale', `${rows.length} lignes scannees`)],
        })),
      importInvoiceRows: (rows: ScanRow[], toLocal: boolean) =>
        setState((s) => {
          const stock = [...s.stock];
          const log = [...s.stockLog];
          for (const r of rows) {
            const idx = stock.findIndex((i) => i.name.toLowerCase() === r.name.toLowerCase());
            if (idx >= 0) {
              const it = stock[idx];
              stock[idx] = toLocal
                ? { ...it, local: it.local + r.qty }
                : { ...it, ordered: it.ordered + r.qty };
            } else {
              stock.push({
                id: uid(),
                name: r.name,
                unit: 'u',
                min: 0,
                local: toLocal ? r.qty : 0,
                home: 0,
                ordered: toLocal ? 0 : r.qty,
                open: 0,
                portionsPerUnit: 0,
                supplierPhone: '',
              });
            }
            log.unshift({
              id: uid(),
              ts: Date.now(),
              item: r.name,
              qty: r.qty,
              status: toLocal ? 'in' : 'ordered',
            });
          }
          return {
            ...s,
            stock,
            stockLog: log,
            history: [...s.history, entry('stockMove', `Facture: ${rows.length} lignes`)],
          };
        }),
      importStockRows: (rows: ScanRow[], zone: 'local' | 'home') =>
        setState((s) => {
          const stock = [...s.stock];
          const log = [...s.stockLog];
          for (const r of rows) {
            const idx = stock.findIndex((i) => i.name.toLowerCase() === r.name.toLowerCase());
            if (idx >= 0)
              stock[idx] =
                zone === 'local'
                  ? { ...stock[idx], local: stock[idx].local + r.qty }
                  : { ...stock[idx], home: stock[idx].home + r.qty };
            else
              stock.push({
                id: uid(),
                name: r.name,
                unit: 'u',
                min: 0,
                local: zone === 'local' ? r.qty : 0,
                home: zone === 'home' ? r.qty : 0,
                ordered: 0,
                open: 0,
                portionsPerUnit: 0,
                supplierPhone: '',
              });
            log.unshift({
              id: uid(),
              ts: Date.now(),
              item: r.name,
              qty: r.qty,
              status: 'in',
            });
          }
          return {
            ...s,
            stock,
            stockLog: log,
            history: [...s.history, entry('stockMove', `Stock ${zone}: ${rows.length} lignes`)],
          };
        }),
      importSortieRows: (rows: ScanRow[]) =>
        setState((s) => {
          const log = [...s.stockLog];
          let total = 0;
          for (const r of rows) {
            const idx = s.stock.findIndex((i) => i.name.toLowerCase() === r.name.toLowerCase());
            if (idx >= 0) {
              log.unshift({ id: uid(), ts: Date.now(), item: r.name, qty: r.qty, status: 'out' });
              total += (r.price ?? 0) * r.qty;
            }
          }
          return {
            ...s,
            stockLog: log,
            control: [
              { id: uid(), ts: Date.now(), box: 'sortie' as ControlBox, amount: total },
              ...s.control,
            ],
            history: [...s.history, entry('stockMove', `Sortie en oeuvre: ${rows.length} lignes`)],
          };
        }),
      importCountRows: (rows: ScanRow[]) =>
        setState((s) => {
          const total = rows.reduce((a, r) => a + r.qty, 0);
          return {
            ...s,
            history: [...s.history, entry('photoOk', `Comptage: ${rows.length} articles, total ${total}`)],
          };
        }),
      applyPack: (
        pack: 'cafe' | 'resto' | 'boutique',
        team: { name: string; shift: Employee['shift']; restDay?: string; salary?: number }[],
        charges: FixedCharges,
      ) =>
        setState((s) => ({
          ...s,
          fixedCharges: charges,
          employees: team.map((m) => ({
            id: uid(),
            name: m.name,
            shift: m.shift,
            restDay: m.restDay ?? '',
            salary: m.salary ?? 0,
          })),
          menuItems: pack === 'boutique' ? s.menuItems : packMenu(pack),
          stock: packStock(pack),
          history: [...s.history, entry('pack', `Pack ${pack} + ${team.length} employes`)],
        })),
      loadDemo: () =>
        setState((s) => ({
          ...s,
          fixedCharges: { employees: 2, salaries: 1600, rent: 800, steg: 390, sonede: 195 },
          movements: demoMovements(),
          employees: s.employees.length
            ? s.employees
            : [
                { id: uid(), name: 'Mohamed', shift: 'matin', restDay: 'Dimanche', salary: 800 },
                { id: uid(), name: 'Salma', shift: 'soir', restDay: 'Lundi', salary: 800 },
              ],
          clients: s.clients.length ? s.clients : demoClients(),
          stock: s.stock.length ? s.stock : demoStock(),
          menuItems: s.menuItems.length ? s.menuItems : demoMenu(),
          stockLog: s.stockLog.length ? s.stockLog : demoStockLog(),
          control: s.control.length ? s.control : demoControl(),
          projects: s.projects.length ? s.projects : demoProjects(),
          history: [...s.history, entry('pack', 'Demo Cafe/Resto chargee')],
        })),
    }),
    [],
  );

  return { state, actions };
}

export type AppActions = ReturnType<typeof useApp>['actions'];

function demoMenu(): MenuItem[] {
  return [
    { id: uid(), name: 'Express', price: 2.2 },
    { id: uid(), name: 'Capucin', price: 2.5 },
    { id: uid(), name: 'Thé à la menthe', price: 1.8 },
    { id: uid(), name: 'Jus d’orange', price: 3.5 },
    { id: uid(), name: 'Croissant', price: 1.2 },
  ];
}

function packMenu(pack: 'cafe' | 'resto' | 'boutique'): MenuItem[] {
  if (pack === 'cafe')
    return [
      { id: uid(), name: 'Express', price: 2.2 },
      { id: uid(), name: 'Capucin', price: 2.5 },
      { id: uid(), name: 'Thé', price: 1.8 },
      { id: uid(), name: 'Eau', price: 1 },
      { id: uid(), name: 'Jus', price: 3.5 },
      { id: uid(), name: 'Croissant', price: 1.2 },
    ];
  return [
    { id: uid(), name: 'Sandwich', price: 6.5 },
    { id: uid(), name: 'Pizza', price: 9 },
    { id: uid(), name: 'Plat du jour', price: 15 },
    { id: uid(), name: 'Boisson', price: 2.5 },
  ];
}

function packStock(pack: 'cafe' | 'resto' | 'boutique'): StockItem[] {
  if (pack === 'cafe')
    return [
      { id: uid(), name: 'Café en grains', unit: 'kg', min: 3, local: 6, home: 2, ordered: 0, open: 0.5, portionsPerUnit: 80, supplierPhone: '' },
      { id: uid(), name: 'Lait', unit: 'L', min: 6, local: 8, home: 0, ordered: 0, open: 1, portionsPerUnit: 8, supplierPhone: '' },
      { id: uid(), name: 'Sucre', unit: 'kg', min: 2, local: 3, home: 1, ordered: 0, open: 0.3, portionsPerUnit: 100, supplierPhone: '' },
      { id: uid(), name: 'Gobelets', unit: 'pièce', min: 100, local: 400, home: 0, ordered: 0, open: 0, portionsPerUnit: 1, supplierPhone: '' },
    ];
  if (pack === 'resto')
    return [
      { id: uid(), name: 'Pain', unit: 'pièce', min: 20, local: 60, home: 0, ordered: 0, open: 0, portionsPerUnit: 1, supplierPhone: '' },
      { id: uid(), name: 'Escalope', unit: 'kg', min: 4, local: 8, home: 2, ordered: 0, open: 0.5, portionsPerUnit: 6, supplierPhone: '' },
      { id: uid(), name: 'Fromage', unit: 'kg', min: 2, local: 3, home: 0, ordered: 0, open: 0.2, portionsPerUnit: 15, supplierPhone: '' },
      { id: uid(), name: 'Frites', unit: 'kg', min: 5, local: 10, home: 0, ordered: 0, open: 1, portionsPerUnit: 8, supplierPhone: '' },
    ];
  return [
    { id: uid(), name: 'Vêtements (lot)', unit: 'pièce', min: 10, local: 40, home: 0, ordered: 0, open: 0, portionsPerUnit: 1, supplierPhone: '' },
    { id: uid(), name: 'Chaussures (lot)', unit: 'pièce', min: 6, local: 18, home: 0, ordered: 0, open: 0, portionsPerUnit: 1, supplierPhone: '' },
    { id: uid(), name: 'Accessoires (lot)', unit: 'pièce', min: 10, local: 25, home: 0, ordered: 0, open: 0, portionsPerUnit: 1, supplierPhone: '' },
  ];
}

function demoClients(): Client[] {
  return [
    { id: uid(), name: 'Bureau Sana', phone: '21620123456' },
    { id: uid(), name: 'Tahar (voisin)', phone: '21698123456' },
  ];
}

function demoStock(): StockItem[] {
  return [
    { id: uid(), name: 'Café moulu', unit: 'kg', min: 3, local: 5, home: 2, ordered: 0, open: 0.5, portionsPerUnit: 80, supplierPhone: '21671000000' },
    { id: uid(), name: 'Lait', unit: 'L', min: 6, local: 4, home: 0, ordered: 12, open: 1, portionsPerUnit: 8, supplierPhone: '21671000000' },
    { id: uid(), name: 'Sucre', unit: 'kg', min: 2, local: 1, home: 3, ordered: 0, open: 0.3, portionsPerUnit: 100, supplierPhone: '21671000000' },
  ];
}

function demoStockLog() {
  return [
    { id: uid(), ts: Date.now() - 3600_000, item: 'Lait', qty: 12, status: 'in' as StockLogStatus },
    { id: uid(), ts: Date.now() - 7200_000, item: 'Café moulu', qty: 0.5, status: 'out' as StockLogStatus },
    { id: uid(), ts: Date.now() - 86400_000, item: 'Sucre', qty: 4, status: 'ordered' as StockLogStatus },
  ];
}

function demoControl(): ControlEntry[] {
  return [
    { id: uid(), ts: Date.now(), box: 'argent', amount: 82.4 },
    { id: uid(), ts: Date.now(), box: 'caisseSheet', amount: 118.7 },
    { id: uid(), ts: Date.now(), box: 'depense', amount: 45 },
    { id: uid(), ts: Date.now(), box: 'offerts', amount: 3.4 },
    { id: uid(), ts: Date.now(), box: 'impayes', amount: 9.5 },
    { id: uid(), ts: Date.now(), box: 'sortie', amount: 13.2 },
  ];
}

function demoMovements(): Movement[] {
  const now = Date.now();
  const mk = (minAgo: number, kind: Movement['kind'], amount: number, note: string): Movement => ({
    id: uid(),
    kind,
    amount,
    note,
    ts: now - minAgo * 60000,
  });
  return [
    mk(5, 'sale', 4.5, 'Café express x2'),
    mk(12, 'sale', 12.4, 'Panini + soda'),
    mk(20, 'sale', 3.2, 'Thé à la menthe'),
    mk(28, 'purchase', 45, 'Pain — boulangerie'),
    mk(30, 'kridi', 9.5, 'Commande bureau'),
    mk(35, 'sale', 7.8, 'Salade niçoise'),
    mk(42, 'advance', 20, 'Avance déjeuner'),
    mk(50, 'free', 0, 'Café offert — contrôleur'),
    mk(55, 'sale', 15.3, 'Plat du jour x2'),
    mk(70, 'sale', 8.9, 'Brique à emporter'),
  ];
}

function demoProjects(): Project[] {
  return [
    {
      id: uid(),
      name: 'Travaux — Nouveau local',
      budget: 15000,
      transferred: 4350,
      steps: [
        { id: uid(), label: 'Peinture', done: true },
        { id: uid(), label: 'Électricité', done: true },
        { id: uid(), label: 'Cuisine équipée', done: false },
        { id: uid(), label: 'Décoration', done: false },
        { id: uid(), label: 'Ouverture', done: false },
      ],
    },
  ];
}
