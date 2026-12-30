/** แจ้งเตือนอัจฉริยะ: วิเคราะห์จากข้อมูลจริง ไม่มีตัวเลขสมมติ */
import { cashBalance, totals, txMonthKey, upcomingEvents } from './calc';
import { daysInMonth, money, monthKey, shiftMonth, toDateKey } from './format';
import type { AppData } from './types';

// ใช้ ref คงที่ต่อชนิด เพื่อให้ฐานข้อมูลกันซ้ำได้ (unique kind+ref+วันที่)
export const INSIGHT_REF = {
  pace: '7d1f0c2a-0001-4a00-8000-00000000a001',
  lowcash: '7d1f0c2a-0002-4a00-8000-00000000a002',
  nolog: '7d1f0c2a-0003-4a00-8000-00000000a003',
};
export interface Insight { ref_id: string; due_date: string; title: string; body: string }

const weekStart = (d: Date) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return toDateKey(x); };

export function smartInsights(d: AppData, today = new Date()): Insight[] {
  const out: Insight[] = [];
  const m = monthKey(today), day = today.getDate(), dim = daysInMonth(m);
  const exp = d.transactions.filter((t) => t.type === 'expense');

  // 1) ใช้เงินเร็วกว่าปกติ: ประมาณการทั้งเดือนจากอัตราที่ใช้ เทียบค่าเฉลี่ย 3 เดือนก่อน (เฉพาะเดือนที่มีข้อมูล)
  const prev = [1, 2, 3].map((k) => shiftMonth(m, -k)).map((pm) => totals(d.transactions.filter((t) => txMonthKey(t.occurred_at) === pm)).expense).filter((v) => v > 0);
  const spent = exp.filter((t) => txMonthKey(t.occurred_at) === m).reduce((a, t) => a + Number(t.amount), 0);
  if (day >= 7 && day < dim && prev.length >= 1) {
    const avg = prev.reduce((a, v) => a + v, 0) / prev.length;
    const proj = (spent / day) * dim;
    if (proj > avg * 1.15 && spent > 0)
      out.push({ ref_id: INSIGHT_REF.pace, due_date: `${m}-01`, title: 'เดือนนี้ใช้เงินเร็วกว่าปกติ', body: `ใช้ไปแล้ว ${money(spent)} บาท ถ้าใช้ระดับนี้ทั้งเดือนจะประมาณ ${money(proj)} บาท สูงกว่าค่าเฉลี่ย ${money(avg)} บาท` });
  }

  // 2) เงินคงเหลืออาจไม่พอจ่ายหนี้และบิลใน 7 วันข้างหน้า (เตือนสัปดาห์ละครั้ง)
  const need = upcomingEvents(d, 7, today).filter((e) => e.kind !== 'salary').reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const cash = cashBalance(d);
  if (need > 0 && cash < need)
    out.push({ ref_id: INSIGHT_REF.lowcash, due_date: weekStart(today), title: 'เงินอาจไม่พอจ่ายหนี้และบิล 7 วันนี้', body: `ต้องจ่ายประมาณ ${money(need)} บาท แต่เงินคงเหลือในแอป ${money(cash)} บาท` });

  // 3) รายจ่ายก้อนใหญ่ผิดปกติ (มากกว่า 3 เท่าของรายจ่ายต่อครั้งเฉลี่ย 90 วัน และ ≥ 1,000 บาท) ภายใน 3 วันล่าสุด
  const d90 = new Date(today); d90.setDate(d90.getDate() - 90);
  const d3 = new Date(today); d3.setDate(d3.getDate() - 3);
  const base = exp.filter((t) => new Date(t.occurred_at) >= d90 && new Date(t.occurred_at) < d3);
  if (base.length >= 10) {
    const avgTx = base.reduce((a, t) => a + Number(t.amount), 0) / base.length;
    for (const t of exp.filter((t) => new Date(t.occurred_at) >= d3 && new Date(t.occurred_at) <= today && Number(t.amount) >= 1000 && Number(t.amount) > avgTx * 3).slice(0, 3))
      out.push({ ref_id: t.id, due_date: toDateKey(new Date(t.occurred_at)), title: 'มีรายจ่ายก้อนใหญ่กว่าปกติ', body: `${t.note || 'รายจ่าย'} ${money(t.amount)} บาท มากกว่ารายจ่ายต่อครั้งเฉลี่ย (${money(avgTx)} บาท) กว่า 3 เท่า` });
  }

  // 4) ไม่ได้จดรายการ 3 วัน (เฉพาะคนที่เคยจดแล้ว)
  if (d.transactions.length) {
    const last = d.transactions.reduce((a, t) => (t.occurred_at > a ? t.occurred_at : a), '');
    const gap = Math.floor((today.getTime() - new Date(last).getTime()) / 86400000);
    if (gap >= 3 && gap < 60) out.push({ ref_id: INSIGHT_REF.nolog, due_date: toDateKey(today), title: `ไม่ได้จดรายการมา ${gap} วันแล้ว`, body: 'น้องกล้ารออยู่นะ จดสั้น ๆ ก็ได้ ตัวเลขจะได้ตรงกับเงินจริง' });
  }
  return out;
}
