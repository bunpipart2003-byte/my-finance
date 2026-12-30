import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../context/DataContext';
import { Card, Empty, PageHeader, Progress, Ring } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { financialHealth, type Health } from '../lib/health';
import { money } from '../lib/format';

import type { Glow } from '../components/ui';
export const healthColor = (s: number | null): Glow => (s === null ? 'purple' : s >= 80 ? 'green' : s >= 60 ? 'cyan' : s >= 40 ? 'yellow' : 'pink');
const mood = (s: number | null) => (s === null ? 'calm' : s >= 80 ? 'cheer' : s >= 60 ? 'happy' : s >= 40 ? 'encourage' : 'worried');
const link: Record<string, string> = { savings: '/goals', debt: '/debts/plan', emergency: '/goals', budget: '/budgets', habit: '/transactions' };

/** การ์ดคะแนนสุขภาพการเงินบนหน้าแรก */
export function HealthCard() {
  const { data } = useData();
  const h = useMemo(() => financialHealth(data), [data]);
  if (!data.transactions.length) return null;
  const weakest = h.parts.filter((p) => p.score !== null).sort((a, b) => a.score! - b.score!)[0];
  return (
    <Link to="/health" className="neon flex items-center gap-4 p-4 press">
      <Ring pct={h.score ?? 0} size={76} stroke={10} color={healthColor(h.score)}><span className="font-game text-xl font-black">{h.score ?? '-'}</span></Ring>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-neutral-500">สุขภาพการเงิน</span>
        <span className="block font-round text-lg font-semibold">{h.grade}</span>
        {weakest && h.score !== null && weakest.score! < 0.7 && <span className="block truncate text-xs text-neutral-500">ควรดูแล: {weakest.label}</span>}
      </span>
    </Link>
  );
}

/** หน้าวิเคราะห์สุขภาพการเงิน */
export function HealthPage() {
  const { data } = useData();
  const h: Health = useMemo(() => financialHealth(data), [data]);
  if (!data.transactions.length) return <div><PageHeader title="สุขภาพการเงิน" back /><Empty title="ยังไม่มีข้อมูล" text="จดรายรับรายจ่ายสักเดือน แล้วน้องกล้าจะวิเคราะห์ให้" /></div>;
  const ranked = [...h.parts].sort((a, b) => (a.score ?? 2) - (b.score ?? 2));
  return (
    <div className="space-y-4">
      <PageHeader title="สุขภาพการเงิน" back />
      <Card className="text-center">
        <div className="flex items-center justify-center gap-4">
          <Ring pct={h.score ?? 0} size={132} stroke={11} color={healthColor(h.score)}><span><span className="block font-game text-4xl font-black">{h.score ?? '-'}</span><span className="text-xs text-neutral-500">จาก 100</span></span></Ring>
          <Mascot mood={mood(h.score)} size={92} />
        </div>
        <p className="mt-2 font-round text-xl font-semibold">{h.grade}</p>
        <p className="text-xs text-neutral-500">{h.months.length ? `คิดจาก ${h.months.length} เดือนเต็มล่าสุด · รายรับเฉลี่ย ${money(h.avgIncome)} · รายจ่ายเฉลี่ย ${money(h.avgExpense)} บาท/เดือน` : 'ยังไม่มีเดือนที่จดครบ คะแนนจะขึ้นเมื่อจบเดือนแรก'}</p>
      </Card>
      <div className="space-y-3">
        {ranked.map((p) => (
          <Link key={p.key} to={link[p.key]} className="neon block p-4 press">
            <div className="flex items-baseline justify-between gap-2"><span className="font-semibold">{p.label}</span><span className="text-sm font-semibold">{p.value}</span></div>
            <div className="my-2"><Progress value={(p.score ?? 0) * 100} tone={p.score === null ? 'brand' : p.score < 0.4 ? 'over' : p.score < 0.7 ? 'warn' : 'brand'} /></div>
            <p className="text-xs text-neutral-500">เป้าที่ดี: {p.target} · น้ำหนัก {p.weight} คะแนน</p>
            {(p.score === null || p.score < 0.7) && <p className="mt-1.5 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{p.tip}</p>}
          </Link>
        ))}
      </div>
      <p className="px-1 text-xs text-neutral-500">คะแนนนี้เป็นตัวชี้วัดคร่าว ๆ จากข้อมูลที่คุณจดในแอป ส่วนที่ข้อมูลยังไม่พอจะไม่ถูกนับ ไม่ใช่คำแนะนำทางการเงินจากผู้เชี่ยวชาญ</p>
    </div>
  );
}
