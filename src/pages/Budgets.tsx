import { useMemo, useState } from 'react';
import { Copy, Table2, Target } from 'lucide-react';
import { BudgetPlan } from '../components/forms/BudgetPlan';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Empty, Money, PageHeader, Progress, Stepper } from '../components/ui';
import { BudgetForm } from '../components/forms/OtherForms';
import { budgetUsage, totals, txMonthKey } from '../lib/calc';
import { fmtMonth, monthKey, shiftMonth } from '../lib/format';
import { thaiError } from '../lib/supabase';
import type { Budget } from '../lib/types';

export function Budgets() {
  const { data, create } = useData();
  const { toast } = useUi();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [form, setForm] = useState<{ open: boolean; initial: Budget | null }>({ open: false, initial: null });
  const [copying, setCopying] = useState(false);
  const [plan, setPlan] = useState(false);
  const usage = useMemo(() => budgetUsage(month, data.budgets, data.transactions).sort((a, b) => (a.budget.expense_category_id ? 1 : 0) - (b.budget.expense_category_id ? 1 : 0)), [month, data.budgets, data.transactions]);
  const prev = shiftMonth(month, -1);
  const prevBudgets = data.budgets.filter((b) => b.month.slice(0, 7) === prev);
  const compare = useMemo(() => Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => {
    const total = data.budgets.filter((b) => b.month.slice(0, 7) === m && !b.expense_category_id)[0];
    const spent = totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === m)).expense;
    return { m, budget: total ? Number(total.amount) : null, spent };
  }), [month, data.budgets, data.transactions]);

  async function copyPrev() {
    setCopying(true);
    try {
      for (const b of prevBudgets) await create('budgets', { month: month + '-01', expense_category_id: b.expense_category_id, amount: b.amount, alert_percent: b.alert_percent });
      toast('คัดลอกงบจากเดือนก่อนแล้ว');
    } catch (e) { toast(thaiError(e), 'err'); } finally { setCopying(false); }
  }

  const name = (b: Budget) => (b.expense_category_id ? data.expenseCategories.find((c) => c.id === b.expense_category_id)?.name ?? 'หมวดที่ถูกลบ' : 'งบรวมทั้งเดือน');

  return (
    <div>
      <PageHeader title="งบประมาณ" back add={usage.length ? { label: 'ตั้งงบ', onClick: () => setForm({ open: true, initial: null }) } : undefined} />
      <Stepper label={fmtMonth(month)} onPrev={() => setMonth(shiftMonth(month, -1))} onNext={() => setMonth(shiftMonth(month, 1))} />
      <button type="button" onClick={() => setPlan(true)} className="press mb-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500/10 py-3 text-sm font-semibold text-brand-700 dark:text-brand-300"><Table2 size={17} />วางแผนงบทุกหมวดในตารางเดียว</button>
      {usage.length === 0 ? (
        <Empty icon={<Target size={40} />} title="ยังไม่ได้ตั้งงบเดือนนี้" text="ตั้งงบรวมหรือแยกตามหมวด แอปจะเตือนเมื่อใช้ใกล้หมดงบ"
          action={<div className="flex flex-col gap-2"><Button onClick={() => setForm({ open: true, initial: null })}>ตั้งงบ</Button>{prevBudgets.length > 0 && <Button variant="ghost" loading={copying} onClick={copyPrev}><Copy size={16} />ใช้งบเดียวกับเดือนก่อน</Button>}</div>} />
      ) : (
        <div className="space-y-3">
          {usage.map((u) => (
            <Card key={u.budget.id} onClick={() => setForm({ open: true, initial: u.budget })}>
              <div className="flex justify-between gap-2"><p className="font-semibold">{name(u.budget)}</p><span className={`text-sm font-semibold ${u.state === 'over' ? 'text-red-500' : u.state === 'warn' ? 'text-amber-500' : 'text-brand-600 dark:text-brand-300'}`}>{Math.round(u.pct)}%</span></div>
              <div className="my-3"><Progress value={u.pct} tone={u.state === 'over' ? 'over' : u.state === 'warn' ? 'warn' : 'brand'} /></div>
              <div className="grid grid-cols-2 text-sm">
                <p><span className="block text-xs text-neutral-500">ใช้ไป</span><Money value={u.spent} className="font-semibold" /></p>
                <p><span className="block text-xs text-neutral-500">{u.left >= 0 ? 'คงเหลือ' : 'เกินงบ'}</span><Money value={Math.abs(u.left)} className={`font-semibold ${u.left < 0 ? 'text-red-500' : ''}`} /> <span className="text-xs text-neutral-500">/ <Money value={u.budget.amount} /></span></p>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Card className="mt-4">
        <h2 className="mb-2 font-semibold">เทียบงบรวมกับรายจ่ายจริง</h2>
        <div className="space-y-2">
          {compare.map((c) => {
            const max = Math.max(1, ...compare.map((x) => Math.max(x.budget ?? 0, x.spent)));
            return (
              <div key={c.m} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-xs">
                <span className="text-neutral-500">{new Date(c.m + '-01T00:00').toLocaleDateString('th-TH', { month: 'short', year: '2-digit' })}</span>
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-orange-400" style={{ width: `${(c.spent / max) * 100}%` }} title="รายจ่ายจริง" />
                  {c.budget !== null && <div className="h-2 rounded-full bg-brand-500/60" style={{ width: `${(c.budget / max) * 100}%` }} title="งบ" />}
                </div>
              </div>
            );
          })}
          <p className="flex gap-4 pt-1 text-xs text-neutral-500"><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-orange-400" />รายจ่ายจริง</span><span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-500/60" />งบรวม</span></p>
        </div>
      </Card>
      <BudgetPlan open={plan} onClose={() => setPlan(false)} month={month} />
      <BudgetForm open={form.open} onClose={() => setForm({ open: false, initial: null })} month={month} initial={form.initial} />
    </div>
  );
}
