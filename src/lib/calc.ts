import type { AppData, Bill, Budget, Debt, DebtPayment, SavingsGoal, SavingsTx, Transaction } from './types';
import { daysInMonth, fromDateKey, monthKey, pad, round2, toDateKey } from './format';

export const txDateKey = (iso: string) => toDateKey(new Date(iso));
export const txMonthKey = (iso: string) => monthKey(new Date(iso));
const sum = <T,>(a: T[], f: (x: T) => number) => round2(a.reduce((s, x) => s + (Number(f(x)) || 0), 0));

// ---------- หนี้ ----------
export interface DebtStats {
  totalPaid: number;
  interestPaid: number;
  principalPaid: number;
  remaining: number;
  paidPct: number; // % ของยอดหนี้เริ่มต้นที่ปลดแล้ว
  monthlyInterest: number; // ดอกเบี้ยโดยประมาณต่อเดือนจากยอดคงเหลือ
  monthsLeft: number | null; // จำนวนงวดที่เหลือโดยประมาณ (null = จ่ายไม่พอดอกเบี้ย / ไม่ได้ตั้งยอดผ่อน)
  nextDue: string | null;
  payments: DebtPayment[];
}

export function debtStats(d: Debt, all: DebtPayment[], today = new Date()): DebtStats {
  const payments = all.filter((p) => p.debt_id === d.id).sort((a, b) => b.paid_at.localeCompare(a.paid_at));
  const totalPaid = sum(payments, (p) => p.amount);
  const interestPaid = sum(payments, (p) => p.interest_amount);
  const principalPaidNow = round2(totalPaid - interestPaid);
  const remaining = Math.max(0, round2(Number(d.opening_balance) - principalPaidNow));
  const principal = Number(d.principal);
  const principalPaid = round2(principal - remaining);
  const paidPct = principal > 0 ? Math.min(100, Math.max(0, (principalPaid / principal) * 100)) : 0;
  const r = Number(d.interest_rate) / 100 / 12;
  const monthlyInterest = round2(remaining * r);
  const pmt = Number(d.monthly_payment);
  let monthsLeft: number | null = null;
  if (remaining <= 0) monthsLeft = 0;
  else if (pmt > 0) {
    if (r === 0) monthsLeft = Math.ceil(remaining / pmt);
    else if (pmt > remaining * r) monthsLeft = Math.ceil(-Math.log(1 - (r * remaining) / pmt) / Math.log(1 + r));
  }
  return {
    totalPaid, interestPaid, principalPaid, remaining, paidPct, monthlyInterest, monthsLeft, payments,
    nextDue: d.due_day && remaining > 0 ? nextOccurrence(d.due_day, today) : null,
  };
}

/** วันที่ครั้งถัดไปของ "วันที่ X ของทุกเดือน" นับจากวันนี้ (รวมวันนี้) */
export function nextOccurrence(day: number, from = new Date()): string {
  const base = new Date(from.getFullYear(), from.getMonth(), 1);
  for (let i = 0; i < 2; i++) {
    const m = monthKey(new Date(base.getFullYear(), base.getMonth() + i, 1));
    const key = `${m}-${pad(Math.min(day, daysInMonth(m)))}`;
    if (key >= toDateKey(from)) return key;
  }
  return toDateKey(from);
}

export const dayInMonth = (day: number, m: string) => `${m}-${pad(Math.min(day, daysInMonth(m)))}`;
export const daysUntil = (key: string, from = new Date()) =>
  Math.round((fromDateKey(key).getTime() - fromDateKey(toDateKey(from)).getTime()) / 86400000);

// ---------- เงินออม ----------
export function savingsBalance(goalId: string, tx: SavingsTx[]): number {
  return sum(tx.filter((t) => t.goal_id === goalId), (t) => (t.type === 'deposit' ? t.amount : -t.amount));
}
export function savingsTotal(goals: SavingsGoal[], tx: SavingsTx[]): number {
  return sum(goals, (g) => savingsBalance(g.id, tx));
}

// ---------- ยอดเงิน ----------
/** ยอดเงินคงเหลือ = รายรับ − รายจ่าย − เงินที่จ่ายหนี้ − เงินที่โอนเข้าเงินออม + เงินที่ถอนจากเงินออม
 *  (การชำระหนี้ไม่ได้นับเป็นรายจ่าย จึงไม่ซ้ำกัน) */
export function cashBalance(d: AppData): number {
  const inc = sum(d.transactions.filter((t) => t.type === 'income'), (t) => t.amount);
  const exp = sum(d.transactions.filter((t) => t.type === 'expense'), (t) => t.amount);
  const debt = sum(d.debtPayments, (p) => p.amount);
  const sav = sum(d.savingsTx, (t) => (t.type === 'deposit' ? t.amount : -t.amount));
  // ยอดยกมาของแต่ละบัญชี (บัญชีหลักเริ่มที่ 0 ยอดเดิมจึงไม่เปลี่ยน) การโอนระหว่างบัญชีรวมแล้วเป็น 0 จึงไม่นับ
  const opening = sum(d.wallets ?? [], (w) => w.opening_balance);
  return round2(opening + inc - exp - debt - sav);
}

// ---------- ยอดเงินแต่ละบัญชี ----------
/** ยอดบัญชี = ยอดยกมา + รายรับ − รายจ่าย − จ่ายหนี้ − ฝากเงินออม + ถอนเงินออม − โอนออก + โอนเข้า
 *  รายการที่ยังไม่มีบัญชี (ก่อนรัน migration) นับเป็นบัญชีหลัก */
export function walletBalances(d: AppData): Map<string, number> {
  const ws = d.wallets ?? [];
  const def = ws.find((w) => w.is_default)?.id ?? ws[0]?.id;
  const m = new Map<string, number>(ws.map((w) => [w.id, Number(w.opening_balance) || 0]));
  const add = (id: string | null | undefined, v: number) => { const k = id && m.has(id) ? id : def; if (k) m.set(k, (m.get(k) ?? 0) + v); };
  for (const t of d.transactions) add(t.wallet_id, t.type === 'income' ? Number(t.amount) : -Number(t.amount));
  for (const p of d.debtPayments) add(p.wallet_id, -Number(p.amount));
  for (const s of d.savingsTx) add(s.wallet_id, s.type === 'deposit' ? -Number(s.amount) : Number(s.amount));
  for (const x of d.walletTransfers ?? []) { add(x.from_wallet_id, -Number(x.amount)); add(x.to_wallet_id, Number(x.amount)); }
  for (const [k, v] of m) m.set(k, round2(v));
  return m;
}

/** มูลค่าสุทธิ = เงินในทุกบัญชี + เงินออม − หนี้คงเหลือ (หนี้แยกจากเงินสด ไม่หักซ้ำ) */
export function netWorth(d: AppData, today = new Date()) {
  const cash = cashBalance(d), savings = savingsTotal(d.savingsGoals, d.savingsTx);
  const debt = round2(sum(d.debts, (x) => debtStats(x, d.debtPayments, today).remaining));
  return { cash, savings, debt, assets: round2(cash + savings), net: round2(cash + savings - debt) };
}

export function totals(tx: Transaction[]) {
  const income = sum(tx.filter((t) => t.type === 'income'), (t) => t.amount);
  const expense = sum(tx.filter((t) => t.type === 'expense'), (t) => t.amount);
  return { income, expense, net: round2(income - expense) };
}

// ---------- ช่วงเวลา ----------
export type PeriodKind = 'day' | 'week' | 'month' | 'year';

export function periodRange(kind: PeriodKind, anchor: Date): { start: Date; end: Date; label: string } {
  const y = anchor.getFullYear(), m = anchor.getMonth(), d = anchor.getDate();
  if (kind === 'day') {
    const start = new Date(y, m, d);
    return { start, end: new Date(y, m, d + 1), label: start.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) };
  }
  if (kind === 'week') {
    const dow = (anchor.getDay() + 6) % 7; // เริ่มวันจันทร์
    const start = new Date(y, m, d - dow), end = new Date(y, m, d - dow + 7);
    const last = new Date(end.getTime() - 86400000);
    return { start, end, label: `${start.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}` };
  }
  if (kind === 'month') {
    const start = new Date(y, m, 1);
    return { start, end: new Date(y, m + 1, 1), label: start.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) };
  }
  const start = new Date(y, 0, 1);
  return { start, end: new Date(y + 1, 0, 1), label: 'ปี ' + start.toLocaleDateString('th-TH', { year: 'numeric' }) };
}

export function shiftAnchor(kind: PeriodKind, anchor: Date, k: number): Date {
  const a = new Date(anchor);
  if (kind === 'day') a.setDate(a.getDate() + k);
  else if (kind === 'week') a.setDate(a.getDate() + 7 * k);
  else if (kind === 'month') a.setMonth(a.getMonth() + k, 1);
  else a.setFullYear(a.getFullYear() + k, 0, 1);
  return a;
}

export const inRange = (iso: string, start: Date, end: Date) => {
  const t = new Date(iso).getTime();
  return t >= start.getTime() && t < end.getTime();
};

// ---------- งบประมาณ ----------
export interface BudgetUsage {
  budget: Budget;
  spent: number;
  left: number;
  pct: number;
  state: 'ok' | 'warn' | 'over';
}

export function budgetUsage(month: string, budgets: Budget[], tx: Transaction[]): BudgetUsage[] {
  const mt = tx.filter((t) => t.type === 'expense' && txMonthKey(t.occurred_at) === month);
  return budgets
    .filter((b) => b.month.slice(0, 7) === month)
    .map((b) => {
      const spent = sum(mt.filter((t) => b.expense_category_id === null || t.expense_category_id === b.expense_category_id), (t) => t.amount);
      const pct = Number(b.amount) > 0 ? (spent / Number(b.amount)) * 100 : 0;
      return { budget: b, spent, left: round2(Number(b.amount) - spent), pct, state: pct >= 100 ? 'over' : pct >= b.alert_percent ? 'warn' : 'ok' };
    });
}

// ---------- ปฏิทิน ----------
export interface CalEvent {
  date: string;
  kind: 'salary' | 'debt_due' | 'bill_due';
  refId: string | null;
  title: string;
  amount: number | null;
}

export function monthEvents(m: string, d: AppData, today = new Date()): CalEvent[] {
  const ev: CalEvent[] = [];
  if (d.profile?.salary_day) ev.push({ date: dayInMonth(d.profile.salary_day, m), kind: 'salary', refId: null, title: 'วันเงินเดือนเข้า', amount: null });
  for (const debt of d.debts) {
    if (!debt.due_day) continue;
    const st = debtStats(debt, d.debtPayments, today);
    if (st.remaining <= 0) continue;
    ev.push({ date: dayInMonth(debt.due_day, m), kind: 'debt_due', refId: debt.id, title: `ชำระหนี้ ${debt.creditor_name}`, amount: Number(debt.monthly_payment) ? Math.min(Number(debt.monthly_payment), st.remaining + st.monthlyInterest) : null });
  }
  for (const b of d.bills as Bill[]) {
    if (!b.active) continue;
    ev.push({ date: dayInMonth(b.due_day, m), kind: 'bill_due', refId: b.id, title: `จ่ายบิล ${b.name}`, amount: Number(b.amount) || null });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}

/** เหตุการณ์ที่ใกล้ถึงภายใน N วัน (ใช้ทำการแจ้งเตือน) */
export function upcomingEvents(d: AppData, days = 30, today = new Date()) {
  const m0 = monthKey(today), m1 = monthKey(new Date(today.getFullYear(), today.getMonth() + 1, 1));
  const t0 = toDateKey(today);
  return [...monthEvents(m0, d, today), ...monthEvents(m1, d, today)]
    .filter((e) => e.date >= t0 && daysUntil(e.date, today) <= days)
    .map((e) => ({ ...e, inDays: daysUntil(e.date, today) }));
}

export function remindDays(e: CalEvent, d: AppData): number {
  if (e.kind === 'debt_due') return d.debts.find((x) => x.id === e.refId)?.remind_days_before ?? 3;
  if (e.kind === 'bill_due') return d.bills.find((x) => x.id === e.refId)?.remind_days_before ?? 3;
  return 1;
}
