import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, PiggyBank } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, Empty, Money, PageHeader, Progress } from '../components/ui';
import { GoalImage } from '../components/GoalImage';
import { Mascot } from '../components/Mascot';
import { GoalForm, SavingsTxForm } from '../components/forms/OtherForms';
import { savingsBalance, savingsTotal } from '../lib/calc';
import { fmtDate, fmtDateTime, money } from '../lib/format';
import type { SavingsTx } from '../lib/types';

export function Savings() {
  const { data } = useData();
  const nav = useNavigate();
  const [form, setForm] = useState(false);
  const total = savingsTotal(data.savingsGoals, data.savingsTx);
  const target = data.savingsGoals.reduce((a, g) => a + Number(g.target_amount), 0);
  return (
    <div>
      <PageHeader title="เป้าหมายการออม" add={data.savingsGoals.length ? { label: 'สร้างเป้าหมาย', onClick: () => setForm(true) } : undefined} />
      <Card media="card_goal_summary" className="mb-4 !p-4">
        <div className="flex items-center gap-3">
          <Mascot mood={target > 0 && total >= target ? 'cheer' : total > 0 ? 'happy' : 'encourage'} size={60} view="side" spot="goals" className="flex-none" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-neutral-500">เงินออมสะสม</p>
            <p className="num text-[28px] font-extrabold leading-tight text-brand-700 dark:text-brand-300"><Money value={total} animate /> <span className="text-base font-semibold text-neutral-400">฿</span></p>
            {target > 0 && <><div className="mt-2"><Progress value={(total / target) * 100} /></div><p className="mt-1 text-xs text-neutral-500">{Math.round(Math.min(100, (total / target) * 100))}% ของเป้าหมายรวม <Money value={target} /> บาท</p></>}
          </div>
        </div>
      </Card>
      {data.savingsGoals.length === 0 ? (
        <Empty icon={<PiggyBank size={40} />} title="ยังไม่มีเป้าหมายการออม" text="ตั้งเป้าหมาย แล้วบันทึกเงินที่ออมได้แต่ละครั้ง" action={<Button onClick={() => setForm(true)}>+ สร้างเป้าหมาย</Button>} />
      ) : (
        <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {data.savingsGoals.map((g) => {
            const bal = savingsBalance(g.id, data.savingsTx), pct = (bal / Number(g.target_amount)) * 100;
            return (
              <Card key={g.id} media={[`goal:${g.id}`, 'card_goal_item']} onClick={() => nav(`/goals/${g.id}`)} className="flex items-center gap-3 !p-3.5">
                <GoalImage image={g.image} className="h-16 w-16 flex-none" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{g.name}{pct >= 100 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">สำเร็จ</span>}</p>
                  <p className="num mb-1.5 text-sm text-neutral-500"><Money value={bal} className="font-semibold text-neutral-800 dark:text-white" /> / <Money value={g.target_amount} /> บาท</p>
                  <Progress value={pct} />
                  <p className="mt-1 flex justify-between text-xs text-neutral-500"><span>{g.target_date ? `ภายใน ${fmtDate(g.target_date)}` : ''}</span><b className="num text-brand-600 dark:text-brand-300">{Math.round(Math.min(100, pct))}%</b></p>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <GoalForm open={form} onClose={() => setForm(false)} />
    </div>
  );
}

export function GoalDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data } = useData();
  const goal = data.savingsGoals.find((g) => g.id === id);
  const [edit, setEdit] = useState(false);
  const [tx, setTx] = useState<{ open: boolean; initial: SavingsTx | null; type: 'deposit' | 'withdraw' }>({ open: false, initial: null, type: 'deposit' });
  const history = useMemo(() => data.savingsTx.filter((t) => t.goal_id === id), [data.savingsTx, id]);
  if (!goal) return <div><PageHeader title="เงินออม" back /><Empty title="ไม่พบเป้าหมายนี้" /></div>;
  const bal = savingsBalance(goal.id, data.savingsTx), left = Math.max(0, Number(goal.target_amount) - bal), pct = (bal / Number(goal.target_amount)) * 100;
  let perMonth: number | null = null, perDay: number | null = null;
  if (goal.target_date && left > 0) {
    const ms = new Date(goal.target_date).getTime() - Date.now();
    const months = Math.max(1, Math.ceil(ms / (30.44 * 86400000)));
    perMonth = left / months;
    perDay = left / Math.max(1, Math.ceil(ms / 86400000));
  }
  return (
    <div>
      <PageHeader title={goal.name} back right={<button onClick={() => setEdit(true)} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="แก้ไขเป้าหมาย"><Pencil size={18} /></button>} />
      <Card className="mb-3 overflow-hidden !p-0">
        <div className="relative"><GoalImage image={goal.image} className="h-36 w-full" rounded="rounded-none" />{pct >= 100 && <div className="absolute bottom-2 right-3"><Mascot mood="cheer" size={64} /></div>}</div>
        <div className="p-4">
        <div className="mb-3"><div className="mb-1 flex items-end justify-between"><span className="text-sm text-neutral-500">ความคืบหน้า</span><b className="font-game text-2xl text-brand-600">{Math.round(Math.min(100, pct))}%</b></div><Progress value={pct} /></div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div><p className="text-xs text-neutral-500">ออมแล้ว</p><p className="font-game text-2xl font-extrabold text-brand-600 dark:text-brand-300"><Money value={bal} animate /></p></div>
          <div><p className="text-xs text-neutral-500">ยังขาด</p><p className="font-game text-2xl font-extrabold"><Money value={left} animate /></p></div>
        </div>
        <p className="text-sm text-neutral-500">สำเร็จ {Math.round(Math.min(100, pct))}% ของเป้าหมาย <Money value={goal.target_amount} /> บาท{perMonth ? ` · ต้องออมเดือนละประมาณ ${data.profile?.hide_amounts ? '••••' : money(perMonth)} บาท` : ''}{perDay ? ` หรือวันละ ${data.profile?.hide_amounts ? '••••' : money(perDay)} บาท` : ''}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={() => setTx({ open: true, initial: null, type: 'deposit' })}>ออมเงิน</Button>
          <Button variant="ghost" disabled={bal <= 0} onClick={() => setTx({ open: true, initial: null, type: 'withdraw' })}>ถอนเงิน</Button>
        </div>
        </div>
      </Card>
      <Card>
        <h2 className="mb-1 font-semibold">ประวัติการออม</h2>
        {history.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">ยังไม่มีรายการ</p> : history.map((t) => (
          <button key={t.id} onClick={() => setTx({ open: true, initial: t, type: t.type })} className="flex w-full items-center justify-between border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
            <span><span className="block font-medium">{t.type === 'deposit' ? 'ออมเงิน' : 'ถอนเงิน'}</span><span className="block text-xs text-neutral-500">{fmtDateTime(t.occurred_at)}{t.note ? ` · ${t.note}` : ''}</span></span>
            <Money value={t.type === 'deposit' ? t.amount : -t.amount} sign className={`font-semibold ${t.type === 'deposit' ? 'text-brand-600 dark:text-brand-300' : 'text-orange-600 dark:text-orange-300'}`} />
          </button>
        ))}
      </Card>
      <GoalForm open={edit} onClose={() => setEdit(false)} initial={goal} onDeleted={() => nav('/goals', { replace: true })} />
      <SavingsTxForm open={tx.open} onClose={() => setTx({ ...tx, open: false, initial: null })} goal={goal} initial={tx.initial} presetType={tx.type} />
    </div>
  );
}
