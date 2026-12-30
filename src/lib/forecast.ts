/** คาดการณ์เงินคงเหลือล่วงหน้า (ประมาณการจากข้อมูลจริง ไม่บันทึกอะไร)
 *  เงินเข้า: เงินเดือนตามวันที่ตั้งไว้ × รายรับเฉลี่ย 3 เดือนเต็มล่าสุด
 *  เงินออก: บิลประจำ + ยอดผ่อนหนี้ตามวันครบกำหนด + ค่าใช้จ่ายทั่วไปเฉลี่ยต่อวัน (ไม่รวมบิล) จาก 90 วันล่าสุด */
import { cashBalance, debtStats, totals, txMonthKey } from './calc';
import { daysInMonth, monthKey, round2, shiftMonth, toDateKey } from './format';
import type { AppData } from './types';

export interface FcEvent { date: string; label: string; amount: number; kind: 'salary' | 'bill' | 'debt' }
export interface Forecast { start: number; points: { date: string; balance: number }[]; low: { date: string; balance: number }; end: number; events: FcEvent[]; dailySpend: number; avgIncome: number; hasSalary: boolean }

export function forecast(d: AppData, days = 60, today = new Date()): Forecast {
  const start = cashBalance(d);
  const cur = monthKey(today);
  const prev = [1, 2, 3].map((k) => shiftMonth(cur, -k)).filter((m) => d.transactions.some((t) => txMonthKey(t.occurred_at) === m));
  const avgIncome = prev.length ? round2(prev.reduce((a, m) => a + totals(d.transactions.filter((t) => txMonthKey(t.occurred_at) === m)).income, 0) / prev.length) : 0;
  const billNames = new Set(d.bills.map((b) => b.name.trim()));
  // ค่าใช้จ่ายทั่วไปต่อวัน: รายจ่ายที่ไม่ใช่บิล ใน 90 วันล่าสุด หารด้วยจำนวนวันที่มีข้อมูลจริง (ไม่เกิน 90)
  const since = new Date(today); since.setDate(since.getDate() - 90);
  const recent = d.transactions.filter((t) => t.type === 'expense' && new Date(t.occurred_at) >= since && new Date(t.occurred_at) <= today);
  const first = recent.reduce((a, t) => Math.min(a, new Date(t.occurred_at).getTime()), today.getTime());
  const span = Math.max(14, Math.min(90, Math.ceil((today.getTime() - first) / 864e5)));
  const dailySpend = recent.length ? round2(recent.filter((t) => !billNames.has((t.note ?? '').trim())).reduce((a, t) => a + Number(t.amount), 0) / span) : 0;

  const events: FcEvent[] = [];
  const todayKey = toDateKey(today);
  const end = new Date(today); end.setDate(end.getDate() + days);
  const endKey = toDateKey(end);
  const paidThisMonth = (name: string) => d.transactions.some((t) => t.type === 'expense' && txMonthKey(t.occurred_at) === cur && (t.note ?? '').trim() === name.trim());
  const remaining = new Map(d.debts.map((x) => [x.id, debtStats(x, d.debtPayments, today).remaining]));
  for (let k = 0; k <= Math.ceil(days / 28) + 1; k++) {
    const m = shiftMonth(cur, k);
    const at = (day: number) => `${m}-${String(Math.min(day, daysInMonth(m))).padStart(2, '0')}`;
    const inRange = (x: string) => x > todayKey && x <= endKey;
    if (d.profile?.salary_day && avgIncome > 0 && inRange(at(d.profile.salary_day))) events.push({ date: at(d.profile.salary_day), label: 'เงินเดือน (ประมาณ)', amount: avgIncome, kind: 'salary' });
    for (const b of d.bills.filter((x) => x.active && Number(x.amount) > 0)) {
      if (!inRange(at(b.due_day)) || (m === cur && paidThisMonth(b.name))) continue;
      events.push({ date: at(b.due_day), label: b.name, amount: -Number(b.amount), kind: 'bill' });
    }
    for (const x of d.debts) {
      const left = remaining.get(x.id) ?? 0;
      if (!x.due_day || !(Number(x.monthly_payment) > 0) || left <= 0 || !inRange(at(x.due_day))) continue;
      if (m === cur && d.debtPayments.some((p) => p.debt_id === x.id && txMonthKey(p.paid_at) === cur)) continue;
      const pay = Math.min(Number(x.monthly_payment), left);
      remaining.set(x.id, left - pay);
      events.push({ date: at(x.due_day), label: `ผ่อน ${x.creditor_name}`, amount: -pay, kind: 'debt' });
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date));
  const points: Forecast['points'] = [{ date: todayKey, balance: start }];
  let bal = start, low = { date: todayKey, balance: start };
  for (let i = 1; i <= days; i++) {
    const dt = new Date(today); dt.setDate(dt.getDate() + i);
    const key = toDateKey(dt);
    bal -= dailySpend;
    for (const e of events) if (e.date === key) bal += e.amount;
    bal = round2(bal);
    points.push({ date: key, balance: bal });
    if (bal < low.balance) low = { date: key, balance: bal };
  }
  return { start, points, low, end: bal, events, dailySpend, avgIncome, hasSalary: !!d.profile?.salary_day && avgIncome > 0 };
}
