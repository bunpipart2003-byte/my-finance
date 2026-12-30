import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, PiggyBank } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, Empty, Fab, Money, PageHeader, Progress } from '../components/ui';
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
      <PageHeader title="เงินออม" back />
      <section className="mb-4 rounded-[28px] bg-[#13304d] p-5 text-white">
        <p className="text-sm text-sky-100/80">เงินออมสะสม (บาท)</p>
        <p className="text-4xl font-bold"><Money value={total} /></p>
        {target > 0 && <><div className="mt-4"><Progress value={(total / target) * 100} /></div><p className="mt-2 text-sm text-sky-100/80">{Math.round((total / target) * 100)}% ของเป้าหมายรวม <Money value={target} /> บาท</p></>}
      </section>
      {data.savingsGoals.length === 0 ? (
        <Empty icon={<PiggyBank size={40} />} title="ยังไม่มีเป้าหมายการออม" text="ตั้งเป้าหมาย แล้วบันทึกเงินที่ออมได้แต่ละครั้ง" action={<Button onClick={() => setForm(true)}>สร้างเป้าหมาย</Button>} />
      ) : (
        <div className="space-y-3">
          {data.savingsGoals.map((g) => {
            const bal = savingsBalance(g.id, data.savingsTx), pct = (bal / Number(g.target_amount)) * 100;
            return (
              <Card key={g.id} onClick={() => nav(`/savings/${g.id}`)}>
                <div className="flex justify-between gap-2"><p className="font-semibold">{g.name}</p><span className="text-sm font-semibold text-brand-600 dark:text-brand-300">{pct >= 100 ? 'สำเร็จ ✓' : `${Math.round(pct)}%`}</span></div>
                <div className="my-3"><Progress value={pct} /></div>
                <p className="text-sm text-neutral-500"><Money value={bal} className="font-semibold text-neutral-800 dark:text-white" /> จาก <Money value={g.target_amount} /> บาท{g.target_date ? ` · ภายใน ${fmtDate(g.target_date)}` : ''}</p>
              </Card>
            );
          })}
        </div>
      )}
      <Fab label="สร้างเป้าหมาย" onClick={() => setForm(true)} />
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
  let perMonth: number | null = null;
  if (goal.target_date && left > 0) {
    const months = Math.max(1, Math.ceil((new Date(goal.target_date).getTime() - Date.now()) / (30.44 * 86400000)));
    perMonth = left / months;
  }
  return (
    <div>
      <PageHeader title={goal.name} back right={<button onClick={() => setEdit(true)} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="แก้ไขเป้าหมาย"><Pencil size={18} /></button>} />
      <Card className="mb-3">
        <div className="grid grid-cols-2 gap-3">
          <div><p className="text-xs text-neutral-500">ออมแล้ว</p><p className="text-2xl font-bold text-brand-600 dark:text-brand-300"><Money value={bal} /></p></div>
          <div><p className="text-xs text-neutral-500">ยังขาด</p><p className="text-2xl font-bold"><Money value={left} /></p></div>
        </div>
        <div className="my-3"><Progress value={pct} /></div>
        <p className="text-sm text-neutral-500">สำเร็จ {Math.round(Math.min(100, pct))}% ของเป้าหมาย <Money value={goal.target_amount} /> บาท{perMonth ? ` · ต้องออมเดือนละประมาณ ${data.profile?.hide_amounts ? '••••' : money(perMonth)} บาท` : ''}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={() => setTx({ open: true, initial: null, type: 'deposit' })}>ออมเงิน</Button>
          <Button variant="ghost" disabled={bal <= 0} onClick={() => setTx({ open: true, initial: null, type: 'withdraw' })}>ถอนเงิน</Button>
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
      <GoalForm open={edit} onClose={() => setEdit(false)} initial={goal} onDeleted={() => nav('/savings', { replace: true })} />
      <SavingsTxForm open={tx.open} onClose={() => setTx({ ...tx, open: false, initial: null })} goal={goal} initial={tx.initial} presetType={tx.type} />
    </div>
  );
}
