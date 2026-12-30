import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, PiggyBank } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, Empty, Fab, Money, PageHeader, Ring, type Glow } from '../components/ui';

const GC: Glow[] = ['cyan', 'purple', 'pink', 'yellow', 'green'];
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
      <PageHeader title="เป้าหมายการออม" />
      <Card glow="cyan" className="mb-4">
        <div className="flex items-center gap-4">
          <Ring pct={target > 0 ? (total / target) * 100 : 0} size={104} color="cyan"><b className="font-game text-xl">{target > 0 ? Math.round(Math.min(100, (total / target) * 100)) : 0}%</b></Ring>
          <div className="min-w-0">
            <p className="text-sm text-neutral-500">เงินออมสะสม (บาท)</p>
            <p className="font-game text-3xl font-extrabold text-neon-cyan [text-shadow:0_0_16px_rgba(45,226,255,.6)]"><Money value={total} animate /></p>
            {target > 0 && <p className="text-xs text-neutral-500">จากเป้าหมายรวม <Money value={target} /> บาท</p>}
          </div>
        </div>
      </Card>
      {data.savingsGoals.length === 0 ? (
        <Empty icon={<PiggyBank size={40} />} title="ยังไม่มีเป้าหมายการออม" text="ตั้งเป้าหมาย แล้วบันทึกเงินที่ออมได้แต่ละครั้ง" action={<Button onClick={() => setForm(true)}>สร้างเป้าหมาย</Button>} />
      ) : (
        <div className="space-y-3">
          {data.savingsGoals.map((g, i) => {
            const bal = savingsBalance(g.id, data.savingsTx), pct = (bal / Number(g.target_amount)) * 100;
            return (
              <Card key={g.id} glow={GC[i % 5]} onClick={() => nav(`/goals/${g.id}`)} className="flex items-center gap-4">
                <Ring pct={pct} size={76} stroke={10} color={GC[i % 5]}><b className="font-game text-sm">{pct >= 100 ? '✓' : `${Math.round(pct)}%`}</b></Ring>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{g.name}{pct >= 100 && <span className="ml-2 text-xs text-neon-yellow">สำเร็จ</span>}</p>
                  <p className="text-sm text-neutral-500"><Money value={bal} className="font-semibold text-neutral-800 dark:text-white" /> / <Money value={g.target_amount} /> บาท</p>
                  {g.target_date && <p className="text-xs text-neutral-500">ภายใน {fmtDate(g.target_date)}</p>}
                </div>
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
      <Card glow="cyan" className="mb-3">
        <div className="mb-3 flex justify-center"><Ring pct={pct} size={170} stroke={9} color="cyan"><b className="font-game text-3xl text-neon-cyan">{Math.round(Math.min(100, pct))}%</b><span className="text-xs text-neutral-500">ของเป้าหมาย</span></Ring></div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div><p className="text-xs text-neutral-500">ออมแล้ว</p><p className="font-game text-2xl font-extrabold text-brand-600 dark:text-neon-green"><Money value={bal} animate /></p></div>
          <div><p className="text-xs text-neutral-500">ยังขาด</p><p className="font-game text-2xl font-extrabold"><Money value={left} animate /></p></div>
        </div>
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
      <GoalForm open={edit} onClose={() => setEdit(false)} initial={goal} onDeleted={() => nav('/goals', { replace: true })} />
      <SavingsTxForm open={tx.open} onClose={() => setTx({ ...tx, open: false, initial: null })} goal={goal} initial={tx.initial} presetType={tx.type} />
    </div>
  );
}
