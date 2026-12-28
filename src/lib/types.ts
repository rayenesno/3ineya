export type Lang = 'fr' | 'ar' | 'en';

export type Activity = 'shop' | 'bakery' | 'cafe' | 'boutique';

export type Currency = 'DT' | 'EUR' | 'USD' | 'MAD' | 'DZD';

export interface Shop {
  name: string;
  city: string;
  activity: Activity;
  currency: Currency;
}

export interface CountRow {
  id: string;
  name: string;
  qty: number;
  price: number;
}

export interface StockModule {
  t0: CountRow[];
  t1: CountRow[];
  t0At: number | null;
  t1At: number | null;
}

export interface SupplierPrice {
  name: string;
  price: number;
}

export interface DayGain {
  id: string;
  date: string;
  gain: number;
  expenses: number;
}

export type MovementKind =
  | 'sale'
  | 'purchase'
  | 'advance'
  | 'conso'
  | 'free'
  | 'kridi'
  | 'repayment'
  | 'fixed';

export interface Movement {
  id: string;
  kind: MovementKind;
  amount: number;
  note: string;
  ts: number;
  employeeId?: string;
  clientId?: string;
  itemId?: string;
  itemQty?: number;
}

export type Shift = 'matin' | 'soir';

export interface Employee {
  id: string;
  name: string;
  shift: Shift;
  restDay: string;
  salary: number;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
}

export interface StockItem {
  id: string;
  name: string;
  unit: string;
  min: number;
  local: number;
  home: number;
  ordered: number;
  open: number;
  portionsPerUnit: number;
  supplierPhone: string;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
}

export type StockLogStatus = 'in' | 'out' | 'ordered';

export interface StockLogEntry {
  id: string;
  ts: number;
  item: string;
  qty: number;
  status: StockLogStatus;
}

export type ControlBox =
  | 'sortie'
  | 'vitrine'
  | 'caisseSheet'
  | 'depense'
  | 'impayes'
  | 'offerts'
  | 'argent';

export interface ControlEntry {
  id: string;
  ts: number;
  box: ControlBox;
  amount: number;
  label?: string;
  qty?: number;
  photo?: string;
}

export interface ProjectStep {
  id: string;
  label: string;
  done: boolean;
}

export interface Project {
  id: string;
  name: string;
  budget: number;
  transferred: number;
  steps: ProjectStep[];
}

export interface FixedCharges {
  employees: number;
  salaries: number;
  rent: number;
  steg: number;
  sonede: number;
}

export type HistoryAction =
  | 'sale'
  | 'purchase'
  | 'advance'
  | 'conso'
  | 'free'
  | 'kridi'
  | 'repayment'
  | 'fixed'
  | 'photoOk'
  | 'photoDel'
  | 'control'
  | 'stockMove'
  | 'teamAdd'
  | 'pack'
  | 'menuImport'
  | 'export';

export interface HistoryEntry {
  id: string;
  ts: number;
  action: HistoryAction;
  details: string;
}

export type ScanType = 'menu' | 'cashier' | 'invoice' | 'stockscan' | 'sortie' | 'count';

export interface ScanRow {
  name: string;
  qty: number;
  price?: number;
}

export interface FridgeItem {
  id: string;
  name: string;
  photo?: string;
  qty: number;
  price: number;
}

export interface AdminClient {
  id: string;
  localId: string;
  name: string;
  phone: string;
  offer: 'm3' | 'm6' | 'y1';
  amount: number;
  code: string;
  activatedAt: number;
  expiresAt: number;
}

export interface AppState {
  adminMasterCode: string;
  adminClients: AdminClient[];
  lang: Lang;
  trialStart: number;
  activated: boolean;
  shop: Shop | null;
  vitrine: StockModule;
  stockRoom: StockModule;
  supplierPrices: SupplierPrice[];
  dayGains: DayGain[];
  fixedCharges: FixedCharges;
  movements: Movement[];
  employees: Employee[];
  clients: Client[];
  stock: StockItem[];
  menuItems: MenuItem[];
  stockLog: StockLogEntry[];
  control: ControlEntry[];
  fridgeRefs: FridgeItem[];
  fridgePhotos: string[];
  fridgeResults: FridgeItem[];
  projects: Project[];
  history: HistoryEntry[];
  geminiKey: string;
  dismissed: string[];
}

export interface Totals {
  sales: number;
  expenses: number;
  drawer: number;
  advances: number;
  kridi: number;
  net: number;
}
