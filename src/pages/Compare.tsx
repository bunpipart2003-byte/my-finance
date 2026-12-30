import { useMemo, useState } from 'react';
import { useData } from '../context/DataContext';
import { Card, Empty, Money, PageHeader, Seg } from '../components/ui';
import { CatIcon } from '../components/CatIcon';
import { txMonthKey } from '../lib/calc';
import { clsx, fromDateKey, monthKey, shiftMonth } from '../lib/format';

/** เทียบหลายเดือน: รายจ่ายแต่ละหมวด 6 หรือ 12 เดือนเรียงเป็นคอลัมน์ ช่องที่สูงกว่าค่าเฉลี่ยของหมวดนั้นมากจะเป็นสีส้ม
 *  ใช้ยอดจากรายการจริง (รายรับ รายจ่าย) ไม่รวมการโอนระหว่างบัญชี และไม่บันทึกอะไร */
export function Compare() {
  const { data } = useData();
  const [n, setN] = useState<'6' | '12'>('6');
  const months = useMemo(() => { const cur = monthKey(new Date()); return Array.from({ length: Number(n) }, (_, i) => shiftMonth(cur, i - Number(n) + 1)); }, [n]);
  const t = useMemo(() => {
    const idx = new Map(months.map((m, i) => [m, i]));
    const cat = new Map<string, number[]>(), inc = Array(months.length).fill(0), exp = Array(months.length).fill(0);
    for (const x of data.transactions) {
      const i = idx.get(txMonthKey(x.occurred_at)); if (i === undefined) continue;
      const a = Number(x.amount);
      if (x.type === 'income') inc[i] += a;
      else { exp[i] += a; const k = x.expense_category_id ?? '-'; if (!cat.has(k)) cat.set(k, Array(months.length).fill(0)); cat.get(k)![i] += a; }
    }
    const rows = [...cat.entries()].map(([id, v]) => ({ id, name: data.expenseCategories.find((c) => c.id === id)?.name ?? 'ไม่ระบุหมวด', v, sum: v.reduce((p, q) => p + q, 0) })).sort((a, b) => b.sum - a.sum);
    return { rows, inc, exp };
  }, [data, months]);
  const label = (m: string) => fromDateKey(m + '-01').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
  const hot = (v: number[], i: number) => { const used = v.filter((x) => x > 0); const avg = used.length ? used.reduce((a, b) => a + b, 0) / used.length : 0; return avg > 0 && v[i] >= avg * 1.3 && used.length >= 2; };
  const cell = 'num whitespace-nowrap px-3 py-2 text-right';
  return (
    <div className="space-y-4">
      <PageHeader title="เทียบหลายเดือน" back />
      <Seg value={n} onChange={setN} options={[{ value: '6', label: '6 เดือน' }, { value: '12', label: '12 เดือน' }]} />
      {t.rows.length === 0 ? <Empty title="ยังไม่มีรายจ่ายในช่วงนี้" text="บันทึกรายจ่ายแล้วตารางเทียบจะขึ้นที่นี่" /> : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-black/[.03] text-xs text-neutral-500 dark:bg-white/[.04]">
              <tr><th className="sticky left-0 bg-inherit px-3 py-2 text-left font-semibold">หมวด</th>{months.map((m) => <th key={m} className="whitespace-nowrap px-3 py-2 text-right font-semibold">{label(m)}</th>)}<th className="px-3 py-2 text-right font-semibold">เฉลี่ย</th></tr>
            </thead>
            <tbody>
              {t.rows.map((r) => (
                <tr key={r.id} className="border-t border-black/5 dark:border-white/[.06]">
                  <td className="sticky left-0 bg-white px-3 py-2 dark:bg-ink-850"><span className="flex items-center gap-2"><CatIcon name={r.name} size={24} /><span className="truncate">{r.name}</span></span></td>
                  {r.v.map((x, i) => <td key={i} className={clsx(cell, hot(r.v, i) ? 'bg-orange-500/15 font-semibold text-orange-700 dark:text-orange-300' : x === 0 && 'text-neutral-400')}>{x ? <Money value={x} /> : '-'}</td>)}
                  <td className={clsx(cell, 'text-neutral-500')}><Money value={r.sum / months.length} /></td>
                </tr>
              ))}
              <tr className="border-t-2 border-black/10 font-semibold dark:border-white/15"><td className="sticky left-0 bg-white px-3 py-2 dark:bg-ink-850">รวมรายจ่าย</td>{t.exp.map((x, i) => <td key={i} className={clsx(cell, 'text-orange-600 dark:text-orange-300')}><Money value={x} /></td>)}<td className={cell}><Money value={t.exp.reduce((a, b) => a + b, 0) / months.length} /></td></tr>
              <tr className="font-semibold"><td className="sticky left-0 bg-white px-3 py-2 dark:bg-ink-850">รายรับ</td>{t.inc.map((x, i) => <td key={i} className={clsx(cell, 'text-emerald-600 dark:text-emerald-300')}><Money value={x} /></td>)}<td className={cell}><Money value={t.inc.reduce((a, b) => a + b, 0) / months.length} /></td></tr>
              <tr className="font-semibold"><td className="sticky left-0 bg-white px-3 py-2 dark:bg-ink-850">คงเหลือ</td>{t.inc.map((x, i) => <td key={i} className={clsx(cell, x - t.exp[i] < 0 && 'text-rose-600')}><Money value={x - t.exp[i]} sign /></td>)}<td className={cell} /></tr>
            </tbody>
          </table>
        </Card>
      )}
      <p className="px-1 text-xs text-neutral-500">ช่องสีส้ม: เดือนที่หมวดนั้นใช้มากกว่าค่าเฉลี่ยของหมวดตั้งแต่ 30% ขึ้นไป ไม่นับการโอนระหว่างบัญชี</p>
    </div>
  );
}
