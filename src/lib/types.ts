export type TxType = 'income' | 'expense';

export interface Profile {
  id: string;
  display_name: string | null;
  currency: string;
  salary_day: number | null;
  pin_hash: string | null;
  hide_amounts: boolean;
  theme: 'dark' | 'light' | 'system';
  emergency_months?: number;
  salary_plan?: SalaryPlan | null;
  no_spend?: { start: string; goal: number } | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TxType;
  amount: number;
  income_category_id: string | null;
  expense_category_id: string | null;
  occurred_at: string;
  note: string | null;
  receipt_path: string | null;
  wallet_id?: string | null;
  client_ref: string;
  created_at: string;
  updated_at: string;
}

export interface Debt {
  id: string;
  user_id: string;
  creditor_name: string;
  debt_type: string;
  principal: number;
  opening_balance: number;
  interest_rate: number;
  monthly_payment: number;
  due_day: number | null;
  remind_days_before: number;
  start_date: string;
  term_months?: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DebtPayment {
  id: string;
  user_id: string;
  debt_id: string;
  amount: number;
  interest_amount: number;
  paid_at: string;
  note: string | null;
  installment_id?: string | null;
  wallet_id?: string | null;
  client_ref: string;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  is_emergency?: boolean;
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  target_date: string | null;
  note: string | null;
  image?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsTx {
  id: string;
  user_id: string;
  goal_id: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  occurred_at: string;
  note: string | null;
  wallet_id?: string | null;
  client_ref: string;
  created_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  month: string; // YYYY-MM-01
  expense_category_id: string | null;
  amount: number;
  alert_percent: number;
  created_at: string;
  updated_at: string;
}

export interface Bill {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  due_day: number;
  expense_category_id: string | null;
  remind_days_before: number;
  active: boolean;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  kind: 'debt_due' | 'bill_due' | 'salary' | 'budget' | 'insight';
  ref_id: string | null;
  due_date: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

export interface DebtInstallment {
  id: string;
  user_id: string;
  debt_id: string;
  no: number;
  due_date: string | null;
  principal: number | null;
  interest: number | null;
  total: number | null;
  balance_after: number | null;
  created_at: string;
}

export interface DebtDocument {
  id: string;
  user_id: string;
  debt_id: string;
  path: string;
  file_name: string | null;
  mime: string | null;
  page_no: number;
  created_at: string;
}

export interface GameEvent {
  id: string;
  user_id: string;
  kind: 'mission' | 'badge';
  code: string;
  period: string;
  xp: number;
  created_at: string;
}

export interface AppData {
  profile: Profile | null;
  incomeCategories: Category[];
  expenseCategories: Category[];
  transactions: Transaction[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  savingsGoals: SavingsGoal[];
  savingsTx: SavingsTx[];
  budgets: Budget[];
  bills: Bill[];
  notifications: AppNotification[];
  gameEvents: GameEvent[];
  installments: DebtInstallment[];
  debtDocuments: DebtDocument[];
  quickEntries: QuickEntry[];
  wallets: Wallet[];
  walletTransfers: WalletTransfer[];
}

export const TABLES = {
  profile: 'profiles',
  incomeCategories: 'income_categories',
  expenseCategories: 'expense_categories',
  transactions: 'transactions',
  debts: 'debts',
  debtPayments: 'debt_payments',
  savingsGoals: 'savings_goals',
  savingsTx: 'savings_transactions',
  budgets: 'budgets',
  bills: 'bills',
  notifications: 'notifications',
  gameEvents: 'game_events',
  installments: 'debt_installments',
  debtDocuments: 'debt_documents',
  quickEntries: 'quick_entries',
  wallets: 'wallets',
  walletTransfers: 'wallet_transfers',
} as const;

export type DataKey = Exclude<keyof AppData, 'profile'>;

export interface QuickEntry {
  id: string;
  user_id: string;
  name: string;
  type: TxType;
  amount: number | null;
  income_category_id: string | null;
  expense_category_id: string | null;
  note: string | null;
  sort_order: number;
  created_at: string;
}

export type WalletKind = 'cash' | 'bank' | 'ewallet' | 'other';
export interface Wallet {
  id: string; user_id: string; name: string; kind: WalletKind; opening_balance: number;
  is_default: boolean; archived: boolean; sort_order: number; note: string | null; created_at: string; updated_at: string;
}
export interface WalletTransfer {
  id: string; user_id: string; from_wallet_id: string; to_wallet_id: string; amount: number;
  occurred_at: string; note: string | null; client_ref: string; created_at: string; updated_at: string;
}
/** แผนแบ่งเงินเดือน: เปอร์เซ็นต์ของแต่ละก้อน รวมกัน 100 */
export interface SalaryPlan { income: number | null; needs: number; wants: number; savings: number; debt: number }
