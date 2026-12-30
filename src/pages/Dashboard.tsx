import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bell, CalendarDays, Eye, EyeOff, PiggyBank, Receipt, Target, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Card, ChartEmpty, Empty, Money } from '../components/ui';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { budgetUsage, cashBalance, debtStats, savingsTotal, totals, txMonthKey, upcomingEvents } from '../lib/calc';
import { fmtDate, monthKey, shiftMonth } from '../lib/format';
import { thaiError } from '../lib/supabase';
import type { Transaction } from '../lib/types';

export function Dashboard() {
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const nav = useNavigate();
  const [edit, setEdit] = useState<Transaction | null>(null);
  const hide = data.profile?.hide_amounts;
  const m = monthKey(new Date());

  const s = useMemo(() => {
    const month = totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === m));
    const debts = data.debts.map((d) => debtStats(d, data.debtPayments));
    const debtLeft = debts.reduce((a, x) => a + x.remaining, 0);
    const debtPaid = debts.reduce((a, x) => a + x.totalPaid, 0);
    const monthlyDebt = data.debts.reduce((a, d, i) => a + (debts[i].remaining > 0 ? Number(d.monthly_payment) : 0), 0);
    const chart = Array.from({ length: 6 }, (_, i) => shiftMonth(m, i - 5)).map((k) => {
      const t = totals(data.transactions.filter((x) => txMonthKey(x.occurred_at) === k));
      return { name: new Date(k + '-01T00:00').toLocaleDateString('th-TH', { month: 'short' }), รายรับ: t.income, รายจ่าย: t.expense };
    });
    return {
      balance: cashBalance(data), month, debtLeft, debtPaid, monthlyDebt, savings: savingsTotal(data.savingsGoals, data.savingsTx), chart,
      upcoming: upcomingEvents(data, 7), budgets: budgetUsage(m, data.budgets, data.transactions).filter((b) => b.state !== 'ok'),
    };
  }, [data, m]);

  const unread = data.notifications.filter((n) => !n.read_at).length;
  const spendPct = s.month.income > 0 ? (s.month.expense / s.month.income) * 100 : null;
  const dti = s.month.income > 0 ? (s.monthlyDebt / s.month.income) * 100 : null;
  const status = s.month.income === 0 && s.month.expense === 0 ? null
    : s.month.net < 0 ? { tone: 'bad', text: 'เดือนนี้รายจ่ายมากกว่ารายรับ' }
    : spendPct !== null && spendPct > 80 ? { tone: 'warn', text: 'ใช้จ่ายเกิน 80% ของรายรับ' }
    : { tone: 'good', text: 'รายรับมากกว่ารายจ่าย การเงินเดือนนี้ดี' };

  async function toggleHide() {
    try { await saveProfile({ hide_amounts: !hide }); } catch (e) { toast(thaiError(e), 'err'); }
  }

  const menu = [
    { to: '/transactions?type=income', label: 'รายรับ', icon: TrendingUp, cls: 'bg-brand-800 text-brand-300' },
    { to: '/transactions?type=expense', label: 'รายจ่าย', icon: TrendingDown, cls: 'bg-[#4a321e] text-orange-300' },
    { to: '/debts', label: 'หนี้สิน', icon: Wallet, cls: 'bg-[#4a2129] text-rose-300' },
    { to: '/savings', label: 'เงินออม', icon: PiggyBank, cls: 'bg-[#1a3453] text-sky-300' },
    { to: '/budgets', label: 'งบประมาณ', icon: Target, cls: 'bg-[#3b2a52] text-violet-300' },
    { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, cls: 'bg-ink-700 text-neutral-200' },
    { to: '/bills', label: 'บิลประจำ', icon: Receipt, cls: 'bg-ink-700 text-neutral-200' },
  ];

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-2">
        <div>
          <p className="text-sm text-neutral-500">สวัสดี{data.profile?.display_name ? ` ${data.profile.display_name}` : ''}</p>
          <h1 className="text-2xl font-bold tracking-wide">MY FINANCE</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={toggleHide} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label={hide ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}>{hide ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          <Link to="/notifications" className="relative grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="การแจ้งเตือน">
            <Bell size={20} />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{unread}</span>}
          </Link>
        </div>
      </header>

      <section className="rounded-[28px] bg-brand-900 p-5 text-white shadow-lg shadow-brand-950/30">
        <p className="text-sm text-brand-100/80">ยอดเงินคงเหลือ (บาท)</p>
        <p className="mt-1 text-4xl font-bold tracking-tight"><Money value={s.balance} /></p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs text-brand-100/80">รายรับเดือนนี้</p><p className="text-lg font-semibold text-brand-300"><Money value={s.month.income} /></p></div>
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-xs text-brand-100/80">รายจ่ายเดือนนี้</p><p className="text-lg font-semibold text-orange-300"><Money value={s.month.expense} /></p></div>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <Card onClick={() => nav('/debts')}><p className="text-xs text-neutral-500">หนี้คงเหลือ</p><p className="font-bold text-rose-500 dark:text-rose-300"><Money value={s.debtLeft} /></p></Card>
        <Card onClick={() => nav('/debts')}><p className="text-xs text-neutral-500">ชำระหนี้แล้ว</p><p className="font-bold text-brand-600 dark:text-brand-300"><Money value={s.debtPaid} /></p></Card>
        <Card onClick={() => nav('/savings')}><p className="text-xs text-neutral-500">เงินออมสะสม</p><p className="font-bold text-sky-600 dark:text-sky-300"><Money value={s.savings} /></p></Card>
      </div>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {menu.map(({ to, label, icon: Icon, cls }) => (
          <Link key={to} to={to} className="flex w-[76px] flex-none flex-col items-center gap-1.5 text-center text-xs font-medium">
            <span className={`grid h-14 w-14 place-items-center rounded-2xl ${cls}`}><Icon size={24} /></span>{label}
          </Link>
        ))}
      </div>

      <Card>
        <h2 className="mb-2 font-semibold">สรุปสถานะทางการเงิน</h2>
        {status ? (
          <div className="space-y-2 text-sm">
            <p className={`rounded-xl px-3 py-2 font-medium ${status.tone === 'good' ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/60 dark:text-brand-200' : status.tone === 'warn' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300'}`}>{status.text}</p>
            <ul className="space-y-1 text-neutral-600 dark:text-neutral-300">
              <li>คงเหลือหลังหักรายจ่ายเดือนนี้ <Money value={s.month.net} sign className="font-semibold" /> บาท</li>
              {spendPct !== null && <li>ใช้จ่าย {Math.round(spendPct)}% ของรายรับ</li>}
              {dti !== null && s.monthlyDebt > 0 && <li>ภาระผ่อนหนี้ {Math.round(dti)}% ของรายรับ{dti > 40 ? ' (สูง ควรไม่เกิน 40%)' : ''}</li>}
            </ul>
          </div>
        ) : <p className="text-sm text-neutral-500">ยังไม่มีรายการเดือนนี้ เริ่มจดรายรับรายจ่ายเพื่อดูสรุป</p>}
      </Card>

      {(s.upcoming.length > 0 || s.budgets.length > 0) && (
        <Card>
          <h2 className="mb-2 font-semibold">ต้องติดตาม</h2>
          <ul className="space-y-2 text-sm">
            {s.upcoming.map((e) => (
              <li key={e.kind + e.refId + e.date} className="flex justify-between gap-2">
                <span>{e.title} <span className="text-neutral-500">· {e.inDays === 0 ? 'วันนี้' : e.inDays === 1 ? 'พรุ่งนี้' : fmtDate(e.date, { day: 'numeric', month: 'short' })}</span></span>
                {e.amount ? <Money value={e.amount} className="font-semibold" /> : null}
              </li>
            ))}
            {s.budgets.map((b) => (
              <li key={b.budget.id} className={b.state === 'over' ? 'text-red-500' : 'text-amber-600 dark:text-amber-400'}>
                {b.budget.expense_category_id ? data.expenseCategories.find((c) => c.id === b.budget.expense_category_id)?.name : 'งบรวม'} ใช้ไป {Math.round(b.pct)}% ของงบ
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-semibold">รายรับและรายจ่าย 6 เดือน</h2>
        <div className="h-56">
          {s.chart.every((c) => !c.รายรับ && !c.รายจ่าย) ? <ChartEmpty text="ยังไม่มีรายรับรายจ่าย กราฟจะแสดงเมื่อเริ่มบันทึก" /> : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.chart} margin={{ left: -12, right: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'currentColor' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} tickFormatter={(v) => (hide ? '' : v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
              <Tooltip cursor={CURSOR} labelStyle={{ color: '#9ca3af' }} formatter={(v: number) => (hide ? '••••' : v.toLocaleString('th-TH'))} contentStyle={{ borderRadius: 12, border: 'none', background: '#161917', color: '#fff' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="รายรับ" fill="#34d38a" radius={[6, 6, 0, 0]} />
              <Bar dataKey="รายจ่าย" fill="#f3a86c" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-semibold">รายการล่าสุด</h2>
          <Link to="/transactions" className="text-sm text-brand-600 dark:text-brand-300">ดูทั้งหมด</Link>
        </div>
        {data.transactions.length ? data.transactions.slice(0, 6).map((t) => <TxRow key={t.id} t={t} onClick={() => setEdit(t)} />) : <Empty title="ยังไม่มีรายการ" text="แตะเมนูรายรับหรือรายจ่ายเพื่อเริ่มบันทึก" />}
      </Card>

      <TxForm open={!!edit} onClose={() => setEdit(null)} initial={edit} />
    </div>
  );
}
