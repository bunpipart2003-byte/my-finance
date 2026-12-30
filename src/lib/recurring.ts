/** รายการประจำ (จากบิลประจำ): หาเดือนนี้ที่ถึงกำหนดแล้วแต่ยังไม่ได้บันทึก ให้ผู้ใช้กดยืนยันเอง */
import { daysInMonth, monthKey, toDateKey } from './format';
import { txMonthKey } from './calc';
import type { AppData, Bill } from './types';

/** UUID ที่ได้จากบิลและเดือนเสมอ ใช้กันบันทึกซ้ำ (ฐานข้อมูลบังคับ client_ref ไม่ซ้ำ) */
export async function billRef(billId: string, month: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`myfinance-bill:${billId}:${month}`))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export interface DueBill { bill: Bill; date: string; ref: string }

/** บิลที่ถึงกำหนดเดือนนี้ (วันครบกำหนด ≤ วันนี้) และยังไม่มีรายการของบิลนั้นในเดือนนี้ */
export async function dueBills(d: AppData, skipped: Set<string>, today = new Date()): Promise<DueBill[]> {
  const m = monthKey(today), t = toDateKey(today);
  const monthTx = d.transactions.filter((x) => x.type === 'expense' && txMonthKey(x.occurred_at) === m);
  const out: DueBill[] = [];
  for (const b of d.bills.filter((x) => x.active && Number(x.amount) > 0)) {
    const date = `${m}-${String(Math.min(b.due_day, daysInMonth(m))).padStart(2, '0')}`;
    if (date > t) continue;
    const ref = await billRef(b.id, m);
    if (skipped.has(ref)) continue;
    // บันทึกไปแล้ว: จากปุ่มนี้ (client_ref ตรง) หรือจากปฏิทิน (หมายเหตุเป็นชื่อบิล)
    if (monthTx.some((x) => x.client_ref === ref || (x.note ?? '').trim() === b.name.trim())) continue;
    out.push({ bill: b, date, ref });
  }
  return out;
}
