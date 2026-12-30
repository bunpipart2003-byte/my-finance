import { useMemo, useState } from 'react';
import { useData } from '../context/DataContext';
import { Card, Empty, Input, Money, PageHeader } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { debtStats } from '../lib/calc';
import { clsx, money, parseAmount } from '../lib/format';
import { simulate, type Method, type PlanDebt } from '../lib/planner';

const fmtMonths = (m: number | null) => (m === null ? 'จ่ายไม่หมด' : m === 0 ? '-' : m < 12 ? `${m} เดือน` : `${Math.floor(m / 12)} ปี${m % 12 ? ` ${m % 12} เดือน` : ''}`);
const freeDate = (m: number | null) => { if (!m) return ''; const d = new Date(); d.setMonth(d.getMonth() + m); return d.toLocaleDateString('th-TH', { month: 'short', year: 'numeric' }); };

/** วางแผนปลดหนี้: เทียบจ่ายขั้นต่ำ / ก้อนเล็กก่อน / ดอกสูงก่อน (ประมาณการ ไม่บันทึกอะไร) */
export function DebtPlan() {
  const { data } = useData();
  const [extra, setExtra] = useState('1000');
  const debts: PlanDebt[] = useMemo(() => data.debts.map((d) => ({ id: d.id, name: d.creditor_name, balance: debtStats(d, data.debtPayments).remaining, rate: Number(d.interest_rate) || 0, payment: Number(d.monthly_payment) || 0 })).filter((d) => d.balance > 0), [data.debts, data.debtPayments]);
  const ex = Math.max(0, parseAmount(extra) || 0);
  const res = useMemo(() => ({
    minimum: simulate(debts, 'minimum', 0),
    snowball: simulate(debts, 'snowball', ex),
    avalanche: simulate(debts, 'avalanche', ex),
  }), [debts, ex]);
  const noPay = debts.filter((d) => d.payment <= 0);
  const best: Method = (res.avalanche.months !== null && (res.snowball.months === null || res.avalanche.totalInterest <= res.snowball.totalInterest)) ? 'avalanche' : 'snowball';
  const saved = res.minimum.months !== null && res[best].months !== null ? res.minimum.totalInterest - res[best].totalInterest : null;

  if (!debts.length) return <div><PageHeader title="วางแผนปลดหนี้" back /><Empty title="ไม่มีหนี้ค้างอยู่" text="ปลดหนี้หมดแล้ว หรือยังไม่ได้บันทึกหนี้" /></div>;

  const rows: { k: Method; title: string; desc: string }[] = [
    { k: 'avalanche', title: 'ดอกสูงก่อน', desc: 'โปะก้อนที่ดอกเบี้ยสูงสุดก่อน เสียดอกน้อยสุด' },
    { k: 'snowball', title: 'ก้อนเล็กก่อน', desc: 'โปะก้อนที่เหลือน้อยสุดก่อน ปิดได้ไว มีกำลังใจ' },
    { k: 'minimum', title: 'จ่ายขั้นต่ำอย่างเดียว', desc: 'จ่ายตามยอดผ่อนเดิม ไม่โปะเพิ่ม' },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="วางแผนปลดหนี้" back />
      <Card>
        <div className="flex items-center gap-3">
          <Mascot mood="encourage" size={70} className="flex-none" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-neutral-500">โปะเพิ่มได้เดือนละ (บาท)</p>
            <Input inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value)} className="mt-1 text-xl font-bold" />
          </div>
        </div>
        {saved !== null && saved > 0 && <p className="mt-3 rounded-2xl bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">ถ้าโปะเพิ่มเดือนละ {money(ex)} บาทแบบ{best === 'avalanche' ? 'ดอกสูงก่อน' : 'ก้อนเล็กก่อน'} จะปลดหนี้ภายใน <b>{fmtMonths(res[best].months)}</b> และประหยัดดอกเบี้ยราว <b>{money(saved)}</b> บาท</p>}
      </Card>

      <div className="space-y-3">
        {rows.map(({ k, title, desc }) => {
          const r = res[k];
          return (
            <Card key={k} className={clsx(k === best && ex > 0 && 'ring-2 ring-brand-500')}>
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-semibold">{title}{k === best && ex > 0 && <span className="ml-2 rounded-full bg-brand-500 px-2 py-0.5 text-xs text-white">แนะนำ</span>}</p><p className="text-xs text-neutral-500">{desc}</p></div>
                <div className="text-right"><p className="font-game text-lg font-black">{fmtMonths(r.months)}</p><p className="text-xs text-neutral-500">{freeDate(r.months)}</p></div>
              </div>
              <div className="mt-2 flex justify-between text-sm"><span className="text-neutral-500">ดอกเบี้ยรวมโดยประมาณ</span>{r.months === null ? <span className="text-rose-600">ยอดผ่อนไม่พอดอกเบี้ย</span> : <Money value={r.totalInterest} className="font-semibold" />}</div>
              {r.order.length > 0 && (
                <ol className="mt-3 space-y-1 border-t border-black/5 pt-3 text-sm dark:border-white/5">
                  {r.order.map((o, i) => <li key={o.id} className="flex justify-between gap-2"><span><span className="mr-1 font-game text-neutral-400">{i + 1}.</span>{o.name}</span><span className="text-neutral-500">ปิดเดือนที่ {o.month}</span></li>)}
                </ol>
              )}
            </Card>
          );
        })}
      </div>
      {noPay.length > 0 && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">ยังไม่ได้ตั้งยอดผ่อนต่อเดือนของ {noPay.map((d) => d.name).join(', ')} ผลจึงคลาดเคลื่อน ตั้งได้ที่หน้าแก้ไขหนี้</p>}
      <p className="px-1 text-xs text-neutral-500">เป็นการประมาณการจากยอดคงเหลือ อัตราดอกเบี้ยต่อปี และยอดผ่อนที่ตั้งไว้ คิดดอกแบบลดต้นลดดอก ตัวเลขจริงตามสัญญาหรือตารางผ่อนอาจต่างไป หน้านี้ไม่บันทึกหรือแก้ไขข้อมูลใด ๆ</p>
    </div>
  );
}
