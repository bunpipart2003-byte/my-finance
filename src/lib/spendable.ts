import { cashBalance, debtStats, txMonthKey } from './calc';
import { daysInMonth, monthKey, toDateKey } from './format';
import type { AppData } from './types';

/** เงินที่ใช้ได้จริงถึงสิ้นเดือน = เงินคงเหลือ − บิลประจำและยอดผ่อนหนี้ที่ยังไม่ได้จ่ายในเดือนนี้
 *  (ใช้กติกาเดียวกับหน้าคาดการณ์: บิลที่มีรายจ่ายชื่อเดียวกันในเดือนนี้ หรือหนี้ที่มีการชำระในเดือนนี้ ถือว่าจ่ายแล้ว)
 *  คำนวณเพื่อแสดงผลเท่านั้น ไม่บันทึกอะไร */
export function spendable(d: AppData, today = new Date()) {
  const cash = cashBalance(d);
  const cur = monthKey(today), t0 = toDateKey(today);
  const at = (day: number) => `${cur}-${String(Math.min(Math.max(1, day), daysInMonth(cur))).padStart(2, '0')}`;
  const items: { label: string; amount: number; date: string }[] = [];
  for (const b of d.bills) {
    if (!b.active || !(Number(b.amount) > 0) || at(b.due_day) < t0) continue;
    const paid = d.transactions.some((t) => t.type === 'expense' && txMonthKey(t.occurred_at) === cur && (t.note ?? '').trim() === b.name.trim());
    if (!paid) items.push({ label: b.name, amount: Number(b.amount), date: at(b.due_day) });
  }
  for (const x of d.debts) {
    if (!x.due_day || !(Number(x.monthly_payment) > 0) || at(x.due_day) < t0) continue;
    const left = debtStats(x, d.debtPayments, today).remaining;
    if (!(left > 0) || d.debtPayments.some((p) => p.debt_id === x.id && txMonthKey(p.paid_at) === cur)) continue;
    items.push({ label: `ผ่อน ${x.creditor_name}`, amount: Math.min(Number(x.monthly_payment), left), date: at(x.due_day) });
  }
  const reserved = Math.round(items.reduce((a, i) => a + i.amount, 0) * 100) / 100;
  return { cash, reserved, free: Math.round((cash - reserved) * 100) / 100, items };
}
