/** คะแนนสุขภาพการเงิน (0-100) จากข้อมูลจริงของผู้ใช้ ใช้ 3 เดือนเต็มล่าสุดเป็นฐาน
 *  ส่วนที่ข้อมูลไม่พอจะไม่ถูกนับ และคะแนนรวมจะเฉลี่ยจากส่วนที่มีข้อมูลเท่านั้น */
import { budgetUsage, cashBalance, debtStats, savingsTotal, totals, txMonthKey } from './calc';
import { monthKey, shiftMonth } from './format';
import type { AppData } from './types';

export interface HealthPart {
  key: 'savings' | 'debt' | 'emergency' | 'budget' | 'habit';
  label: string;
  score: number | null; // 0-1, null = ข้อมูลไม่พอ
  weight: number;
  value: string;        // ค่าที่วัดได้ อ่านง่าย
  target: string;       // เป้าที่ดี
  tip: string;          // คำแนะนำเมื่อยังไม่ดี
}
export interface Health { score: number | null; grade: string; parts: HealthPart[]; months: string[]; avgIncome: number; avgExpense: number }

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function financialHealth(d: AppData, today = new Date()): Health {
  const cur = monthKey(today);
  const months = [1, 2, 3].map((k) => shiftMonth(cur, -k));
  const tx = d.transactions.filter((t) => months.includes(txMonthKey(t.occurred_at)));
  // นับเฉพาะเดือนที่มีการจดรายการ จะได้ไม่เฉลี่ยกับเดือนที่ยังไม่เริ่มใช้แอป
  const active = months.filter((m) => tx.some((t) => txMonthKey(t.occurred_at) === m));
  const n = active.length || 1;
  const t = totals(tx);
  const avgIncome = t.income / n, avgExpense = t.expense / n;
  const openDebts = d.debts.filter((x) => debtStats(x, d.debtPayments, today).remaining > 0);
  const monthlyDebt = openDebts.reduce((a, x) => a + (Number(x.monthly_payment) || 0), 0);
  const liquid = Math.max(0, cashBalance(d)) + Math.max(0, savingsTotal(d.savingsGoals, d.savingsTx));

  const parts: HealthPart[] = [];
  // 1) อัตราการออม = (รายรับ − รายจ่าย − จ่ายหนี้) / รายรับ เป้า 20%
  const debtPaid3 = d.debtPayments.filter((p) => months.includes(txMonthKey(p.paid_at))).reduce((a, p) => a + Number(p.amount), 0);
  const sr = t.income > 0 ? (t.income - t.expense - debtPaid3) / t.income : null;
  parts.push({ key: 'savings', label: 'อัตราการออม', weight: 25, score: sr === null ? null : clamp(sr / 0.2), value: sr === null ? 'ยังไม่มีรายรับ' : pct(sr),
    target: 'เหลือเก็บ 20% ของรายรับขึ้นไป', tip: 'ตั้งงบรายจ่ายหมวดที่ใช้เยอะ และโอนเข้าเงินออมทันทีที่เงินเดือนเข้า' });
  // 2) ภาระหนี้ต่อรายได้ = ยอดผ่อนต่อเดือน / รายรับเฉลี่ย ดีถ้า ≤ 15% แย่ถ้า ≥ 50%
  const dti = avgIncome > 0 ? monthlyDebt / avgIncome : null;
  parts.push({ key: 'debt', label: 'ภาระหนี้ต่อรายได้', weight: 25, score: !openDebts.length ? 1 : dti === null ? null : clamp((0.5 - dti) / 0.35), value: !openDebts.length ? 'ไม่มีหนี้' : dti === null ? 'ยังไม่มีรายรับ' : pct(dti),
    target: 'ยอดผ่อนรวมไม่เกิน 15% ของรายรับ (เกิน 40% ถือว่าตึง)', tip: 'ใช้หน้าวางแผนปลดหนี้ โปะก้อนดอกสูงก่อน และงดก่อหนี้ใหม่' });
  // 3) เงินสำรองฉุกเฉิน = (เงินคงเหลือ + เงินออม) / รายจ่ายเฉลี่ยต่อเดือน เป้า 6 เดือน
  const ef = avgExpense > 0 ? liquid / avgExpense : null;
  parts.push({ key: 'emergency', label: 'เงินสำรองฉุกเฉิน', weight: 20, score: ef === null ? null : clamp(ef / 6), value: ef === null ? 'ยังไม่มีรายจ่าย' : `${ef.toFixed(1)} เดือน`,
    target: 'พอใช้ 6 เดือนขึ้นไป', tip: 'ตั้งเป้าหมายเงินออม "เงินฉุกเฉิน" และฝากทุกเดือนแม้ยอดน้อย' });
  // 4) คุมงบ = สัดส่วนงบเดือนนี้ที่ยังไม่เกิน
  const bu = budgetUsage(cur, d.budgets, d.transactions);
  const within = bu.filter((u) => u.state !== 'over').length;
  parts.push({ key: 'budget', label: 'คุมงบประมาณ', weight: 15, score: bu.length ? within / bu.length : null, value: bu.length ? `ไม่เกินงบ ${within}/${bu.length} หมวด` : 'ยังไม่ได้ตั้งงบเดือนนี้',
    target: 'ทุกหมวดไม่เกินงบ', tip: bu.length ? 'ดูหมวดที่เกินงบ แล้วลดหรือปรับงบให้สมจริง' : 'ตั้งงบเดือนนี้ในหน้างบประมาณ จะได้คะแนนส่วนนี้' });
  // 5) วินัยการจด = จำนวนวันที่จดใน 30 วันล่าสุด เป้า 20 วัน
  const since = new Date(today); since.setDate(since.getDate() - 30);
  const days = new Set(d.transactions.filter((x) => new Date(x.occurred_at) >= since && new Date(x.occurred_at) <= today).map((x) => x.occurred_at.slice(0, 10))).size;
  parts.push({ key: 'habit', label: 'วินัยการจดบันทึก', weight: 15, score: d.transactions.length ? clamp(days / 20) : null, value: `${days} วันใน 30 วัน`,
    target: 'จดอย่างน้อย 20 วันต่อเดือน', tip: 'ใช้ปุ่มรายการโปรดหรือพิมพ์ด่วน จดได้ในไม่กี่วินาที' });

  const have = parts.filter((p) => p.score !== null);
  const w = have.reduce((a, p) => a + p.weight, 0);
  // ต้องมีอย่างน้อยอัตราการออมหรือเงินสำรอง จึงจะให้คะแนนรวม
  const score = w >= 40 && have.some((p) => p.key === 'savings' || p.key === 'emergency') ? Math.round(have.reduce((a, p) => a + p.score! * p.weight, 0) / w * 100) : null;
  const grade = score === null ? 'ข้อมูลยังไม่พอ' : score >= 80 ? 'แข็งแรงมาก' : score >= 60 ? 'ดี' : score >= 40 ? 'พอใช้' : 'ต้องดูแล';
  return { score, grade, parts, months: active, avgIncome, avgExpense };
}
