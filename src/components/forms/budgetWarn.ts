import { txMonthKey } from '../../lib/calc';
import { warn as warnHaptic } from '../../lib/haptics';
import { money } from '../../lib/format';
import type { AppData } from '../../lib/types';
import type { ToastKind } from '../../context/UiContext';

/** เตือนการใช้เงินหลังบันทึกรายจ่ายใหม่: ทำให้งบเดือนนั้นเกินหรือใกล้หมด (อ่านข้อมูลอย่างเดียว ไม่เปลี่ยนการคำนวณ) */
export function budgetWarn(data: AppData, cat: string, amount: number, when: Date, toast: (t: string, k?: ToastKind) => void) {
  const m = txMonthKey(when.toISOString());
  const spentBefore = (catId: string | null) => data.transactions.filter((t) => t.type === 'expense' && txMonthKey(t.occurred_at) === m && (catId === null || t.expense_category_id === catId)).reduce((x, t) => x + Number(t.amount), 0);
  for (const b of data.budgets.filter((b) => b.month.slice(0, 7) === m && (b.expense_category_id === null || b.expense_category_id === cat))) {
    const after = spentBefore(b.expense_category_id) + amount, lim = Number(b.amount);
    const nm = b.expense_category_id ? data.expenseCategories.find((c) => c.id === b.expense_category_id)?.name ?? 'หมวดนี้' : 'งบรวม';
    if (after > lim) { warnHaptic(); setTimeout(() => toast(`${nm} เกินงบแล้ว ${money(after - lim)} บาท`, 'warn'), 900); return; }
    if (after >= lim * (b.alert_percent / 100)) { setTimeout(() => toast(`${nm} ใช้ไป ${Math.round((after / lim) * 100)}% ของงบ เหลือ ${money(lim - after)} บาท`, 'warn'), 900); return; }
  }
}
