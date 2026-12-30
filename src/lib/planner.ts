/**
 * วางแผนปลดหนี้ (ประมาณการ): จำลองการจ่ายรายเดือน
 * - ทุกก้อนจ่ายขั้นต่ำ = ยอดผ่อนต่อเดือนที่ตั้งไว้
 * - เงินเพิ่มต่อเดือน + ยอดผ่อนของก้อนที่ปิดแล้ว ถูกโยนไปที่ก้อนเป้าหมายตามวิธีที่เลือก
 * - ดอกเบี้ยคิดแบบลดต้นลดดอก = ยอดคงเหลือ × อัตราต่อปี / 12 (ตัวเลขจริงตามสัญญาอาจต่างไป)
 */
export type Method = 'minimum' | 'snowball' | 'avalanche';
export interface PlanDebt { id: string; name: string; balance: number; rate: number; payment: number }
export interface PlanResult {
  months: number | null;          // null = จ่ายไม่หมดภายใน 50 ปี (ยอดผ่อนไม่พอดอกเบี้ย)
  totalInterest: number;
  order: { id: string; name: string; month: number }[];
  stuck: string[];                 // ก้อนที่ยอดผ่อนไม่พอจ่ายดอกเบี้ยรายเดือน
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function simulate(input: PlanDebt[], method: Method, extra = 0, maxMonths = 600): PlanResult {
  const ds = input.filter((d) => d.balance > 0).map((d) => ({ ...d }));
  const stuck = ds.filter((d) => d.payment <= d.balance * d.rate / 1200 && !(extra > 0 && method !== 'minimum')).map((d) => d.name);
  const order: PlanResult['order'] = [];
  let interest = 0;
  const pickTarget = () => {
    const open = ds.filter((d) => d.balance > 0.005);
    if (!open.length || method === 'minimum') return null;
    return open.sort((a, b) => (method === 'snowball' ? a.balance - b.balance || b.rate - a.rate : b.rate - a.rate || a.balance - b.balance))[0];
  };
  for (let m = 1; m <= maxMonths; m++) {
    if (!ds.some((d) => d.balance > 0.005)) break;
    // ดอกเบี้ยเดือนนี้
    for (const d of ds) if (d.balance > 0.005) { const i = d.balance * d.rate / 1200; d.balance += i; interest += i; }
    // จ่ายขั้นต่ำ
    let pool = method === 'minimum' ? 0 : extra;
    for (const d of ds) {
      if (d.balance <= 0.005) { if (method !== 'minimum') pool += d.payment; continue; }
      const pay = Math.min(d.payment, d.balance);
      d.balance -= pay;
      if (method !== 'minimum') pool += d.payment - pay;
    }
    // โยนเงินที่เหลือไปที่ก้อนเป้าหมาย
    while (pool > 0.005) {
      const t = pickTarget();
      if (!t) break;
      const pay = Math.min(pool, t.balance);
      t.balance -= pay; pool -= pay;
    }
    for (const d of ds) if (d.balance <= 0.005 && !order.some((o) => o.id === d.id)) { d.balance = 0; order.push({ id: d.id, name: d.name, month: m }); }
  }
  const done = ds.every((d) => d.balance <= 0.005);
  return { months: done ? (order.length ? Math.max(...order.map((o) => o.month)) : 0) : null, totalInterest: r2(interest), order, stuck };
}
