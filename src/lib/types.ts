export type TxType = 'income' | 'expense';

export interface Profile {
  id: string;
  display_name: string | null;
  currency: string;
  salary_day: number | null;
  pin_hash: string | null;
  hide_amounts: boolean;
  theme: 'dark' | 'light' | 'system';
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
  client_ref: string;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  name: string;
  target_amount: number;
  target_date: string | null;
  note: string | null;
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
  kind: 'debt_due' | 'bill_due' | 'salary' | 'budget';
  ref_id: string | null;
  due_date: string;
  title: string;
  body: string | null;
  read_at: string | null;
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
} as const;

export type DataKey = Exclude<keyof AppData, 'profile'>;
