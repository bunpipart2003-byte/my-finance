import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Bell, CalendarDays, ChartPie, ChevronRight, Eye, EyeOff, Flame, Minus, Plus, Receipt, Settings as Gear, Target } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Card, ChartEmpty, Empty, Money, Ring } from '../components/ui';
import { XpBar } from '../components/GameBits';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { budgetUsage, cashBalance, debtStats, savingsBalance, totals, txMonthKey, upcomingEvents } from '../lib/calc';
import { fmtDate, monthKey, shiftMonth } from '../lib/format';
import { catName } from '../lib/selectors';
import { thaiError } from '../lib/supabase';
import { useGameState } from '../lib/useGame';
import type { Transaction, TxType } from '../lib/types';

const PIE = ['#2bff88', '#b26bff', '#2de2ff', '#ff4fd8', '#ffd23f', '#5eead4', '#f97316', '#a3a3a3'];
const tip = { borderRadius: 12, border: '1px solid rgba(43,255,136,.3)', background: '#0a110d', color: '#fff' };

export function Dashboard() {
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const nav = useNavigate();
  const g = useGameState();
  const [form, setForm] = useState<{ open: boolean; initial: Transaction | null; type: TxType }>({ open: false, initial: null, type: 'expense' });
  const hide = !!data.profile?.hide_amounts;
  const m = monthKey(new Date());

  const s = useMemo(() => {
    const mt = data.transactions.filter((t) => txMonthKey(t.occurred_at) === m);
    const month = totals(mt);
    const debts = data.debts.map((d) => debtStats(d, data.debtPayments));
    const debtLeft = debts.reduce((a, x) => a + x.remaining, 0);
    const monthlyDebt = data.debts.reduce((a, d, i) => a + (debts[i].remaining > 0 ? Number(d.monthly_payment) : 0), 0);
    const cats = new Map<string, number>();
    for (const t of mt.filter((x) => x.type === 'expense')) cats.set(catName(data, t), (cats.get(catName(data, t)) ?? 0) + Number(t.amount));
    const catList = [...cats.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const chart = Array.from({ length: 6 }, (_, i) => shiftMonth(m, i - 5)).map((k) => {
      const t = totals(data.transactions.filter((x) => txMonthKey(x.occurred_at) === k));
      return { name: new Date(k + '-01T00:00').toLocaleDateString('th-TH', { month: 'short' }), รายรับ: t.income, รายจ่าย: t.expense };
    });
    const goals = data.savingsGoals.map((g) => ({ g, bal: savingsBalance(g.id, data.savingsTx) }));
    return { balance: cashBalance(data), month, debtLeft, monthlyDebt, catList, chart, goals, upcoming: upcomingEvents(data, 7), budgets: budgetUsage(m, data.budgets, data.transactions).filter((b) => b.state !== 'ok') };
  }, [data, m]);

  const unread = data.notifications.filter((n) => !n.read_at).length;
  const spendPct = s.month.income > 0 ? (s.month.expense / s.month.income) * 100 : null;
  async function toggleHide() { try { await saveProfile({ hide_amounts: !hide }); } catch (e) { toast(thaiError(e), 'err'); } }
  const fmtV = (v: number) => (hide ? '••••' : v.toLocaleString('th-TH'));
  const iconBtn = 'press grid h-11 w-11 place-items-center rounded-2xl bg-black/5 dark:bg-white/[.06] dark:ring-1 dark:ring-white/10';

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3 pt-2">
        <Link to="/rewards" className="press relative grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-neon-purple to-neon-cyan font-game text-lg font-extrabold text-ink-950 shadow-[0_0_20px_-4px_rgba(178,107,255,.9)]" aria-label={`เลเวล ${g.level.level}`}>
          {g.level.level}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-neutral-500">สวัสดี {data.profile?.display_name ?? ''}</p>
          <h1 className="font-game text-xl font-extrabold tracking-wider">MY FINANCE</h1>
        </div>
        <button onClick={toggleHide} className={iconBtn} aria-label={hide ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}>{hide ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        <Link to="/notifications" className={`${iconBtn} relative`} aria-label="การแจ้งเตือน">
          <Bell size={19} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-neon-pink px-1 text-[11px] font-bold text-ink-950">{unread}</span>}
        </Link>
        <Link to="/settings" className={iconBtn} aria-label="ตั้งค่า"><Gear size={19} /></Link>
      </header>

      {/* การ์ดยอดเงินรวมเรืองแสง */}
      <section className="relative overflow-hidden rounded-[30px] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-5 text-ink-950 shadow-[0_0_50px_-12px_rgba(43,255,136,.9)] animate-rise">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/25 blur-2xl" />
        <p className="text-sm font-semibold opacity-80">ยอดเงินคงเหลือ (บาท)</p>
        <p className="mt-1 font-game text-[40px] font-extrabold leading-tight tracking-tight"><Money value={s.balance} animate /></p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
          <div className="rounded-2xl bg-ink-950/15 p-2.5"><p className="opacity-75">รายรับเดือนนี้</p><p className="font-bold"><Money value={s.month.income} animate /></p></div>
          <div className="rounded-2xl bg-ink-950/15 p-2.5"><p className="opacity-75">รายจ่ายเดือนนี้</p><p className="font-bold"><Money value={s.month.expense} animate /></p></div>
          <div className="rounded-2xl bg-ink-950/15 p-2.5"><p className="opacity-75">หนี้คงเหลือ</p><p className="font-bold"><Money value={s.debtLeft} animate /></p></div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => setForm({ open: true, initial: null, type: 'income' })} className="press neon glow-cyan flex h-16 items-center justify-center gap-2 font-semibold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-neon-cyan/15 text-neon-cyan"><Plus size={20} /></span>เพิ่มรายรับ</button>
        <button onClick={() => setForm({ open: true, initial: null, type: 'expense' })} className="press neon glow-pink flex h-16 items-center justify-center gap-2 font-semibold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-neon-pink/15 text-neon-pink"><Minus size={20} /></span>เพิ่มรายจ่าย</button>
      </div>

      {/* เลเวลและสตรีก */}
      <Card glow="purple" onClick={() => nav('/rewards')}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between"><p className="font-semibold">เลเวล {g.level.level} · {g.level.title}</p><span className="font-game text-xs text-neutral-500">{g.level.into}/{g.level.need} XP</span></div>
            <div className="mt-2"><XpBar pct={g.level.pct} /></div>
          </div>
          <div className="flex flex-none flex-col items-center rounded-2xl bg-neon-yellow/10 px-3 py-2 text-neon-yellow">
            <Flame size={20} /><span className="font-game text-lg font-extrabold leading-none">{g.streak.current}</span><span className="text-[10px]">วันติด</span>
          </div>
        </div>
        {g.ready && <p className="mt-2 text-xs text-neutral-500">ภารกิจวันนี้สำเร็จ {g.missions.filter((x) => x.scope === 'daily' && x.progress >= x.goal).length}/{g.missions.filter((x) => x.scope === 'daily').length}</p>}
      </Card>

      {/* เป้าหมายการออม */}
      <section>
        <div className="mb-2 flex items-center justify-between px-1"><h2 className="font-semibold">Savings Goals</h2><Link to="/goals" className="flex items-center text-sm text-brand-600 dark:text-brand-300">ทั้งหมด<ChevronRight size={16} /></Link></div>
        {s.goals.length === 0 ? (
          <Card glow="cyan" onClick={() => nav('/goals')}><div className="flex items-center gap-3"><Target className="text-neon-cyan" /><span className="text-sm">ยังไม่มีเป้าหมาย แตะเพื่อสร้างเป้าหมายแรก</span></div></Card>
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {s.goals.map(({ g: goal, bal }, i) => {
              const pct = (bal / Number(goal.target_amount)) * 100;
              return (
                <Card key={goal.id} glow={(['cyan', 'purple', 'pink', 'yellow', 'green'] as const)[i % 5]} onClick={() => nav(`/goals/${goal.id}`)} className="w-44 flex-none snap-start text-center">
                  <div className="flex justify-center"><Ring pct={pct} size={96} color={(['cyan', 'purple', 'pink', 'yellow', 'green'] as const)[i % 5]}><b className="font-game text-lg">{Math.round(Math.min(100, pct))}%</b></Ring></div>
                  <p className="mt-2 truncate font-semibold">{goal.name}</p>
                  <p className="text-xs text-neutral-500"><Money value={bal} /> / <Money value={goal.target_amount} /></p>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* วิเคราะห์การใช้จ่าย */}
      <Card glow="pink">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">Spending Analytics</h2><Link to="/reports" className="flex items-center text-sm text-brand-600 dark:text-brand-300">รายงาน<ChevronRight size={16} /></Link></div>
        {s.catList.length === 0 ? <div className="h-28"><ChartEmpty text="ยังไม่มีรายจ่ายเดือนนี้" /></div> : (
          <div className="flex items-center gap-3">
            <div className="h-32 w-32 flex-none">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={s.catList} dataKey="value" innerRadius="62%" outerRadius="100%" paddingAngle={3} stroke="none">{s.catList.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie></PieChart></ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {s.catList.slice(0, 5).map((c, i) => (
                <li key={c.name} className="flex items-center gap-2"><i className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: PIE[i % PIE.length], boxShadow: `0 0 8px ${PIE[i % PIE.length]}` }} /><span className="flex-1 truncate">{c.name}</span><span className="text-neutral-500">{Math.round((c.value / s.month.expense) * 100)}%</span></li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-3 h-36">
          {s.chart.every((c) => !c.รายรับ && !c.รายจ่าย) ? <ChartEmpty text="กราฟ 6 เดือนจะแสดงเมื่อเริ่มบันทึก" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.chart} margin={{ left: 0, right: 0, top: 4 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={CURSOR} formatter={fmtV} contentStyle={tip} labelStyle={{ color: '#9ca3af' }} />
                <Bar dataKey="รายรับ" fill="#2de2ff" radius={[6, 6, 0, 0]} /><Bar dataKey="รายจ่าย" fill="#ff4fd8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        {spendPct !== null && <p className={`mt-2 text-sm ${s.month.net < 0 ? 'text-red-500' : spendPct > 80 ? 'text-amber-500' : 'text-neutral-500'}`}>{s.month.net < 0 ? 'เดือนนี้รายจ่ายมากกว่ารายรับ' : `ใช้ไป ${Math.round(spendPct)}% ของรายรับเดือนนี้`}{s.monthlyDebt > 0 && s.month.income > 0 ? ` · ภาระผ่อน ${Math.round((s.monthlyDebt / s.month.income) * 100)}%` : ''}</p>}
      </Card>

      {(s.upcoming.length > 0 || s.budgets.length > 0) && (
        <Card glow="yellow">
          <h2 className="mb-2 font-semibold">ต้องติดตาม</h2>
          <ul className="space-y-2 text-sm">
            {s.upcoming.map((e) => (
              <li key={e.kind + e.refId + e.date} className="flex justify-between gap-2"><span>{e.title} <span className="text-neutral-500">· {e.inDays === 0 ? 'วันนี้' : e.inDays === 1 ? 'พรุ่งนี้' : fmtDate(e.date, { day: 'numeric', month: 'short' })}</span></span>{e.amount ? <Money value={e.amount} className="font-semibold" /> : null}</li>
            ))}
            {s.budgets.map((b) => <li key={b.budget.id} className={b.state === 'over' ? 'text-red-500' : 'text-amber-500'}>{b.budget.expense_category_id ? data.expenseCategories.find((c) => c.id === b.budget.expense_category_id)?.name : 'งบรวม'} ใช้ไป {Math.round(b.pct)}% ของงบ</li>)}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-2">
        {[{ to: '/budgets', label: 'งบประมาณ', icon: Target, c: 'text-neon-purple' }, { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, c: 'text-neon-cyan' }, { to: '/bills', label: 'บิลประจำ', icon: Receipt, c: 'text-neon-yellow' }, { to: '/reports', label: 'รายงาน', icon: ChartPie, c: 'text-neon-pink' }].map(({ to, label, icon: Icon, c }) => (
          <Link key={to} to={to} className="press neon flex flex-col items-center gap-1.5 py-3 text-xs font-semibold"><Icon size={22} className={c} />{label}</Link>
        ))}
      </div>

      <Card>
        <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">รายการล่าสุด</h2><Link to="/transactions" className="text-sm text-brand-600 dark:text-brand-300">ดูทั้งหมด</Link></div>
        {data.transactions.length ? data.transactions.slice(0, 5).map((t) => <TxRow key={t.id} t={t} onClick={() => setForm({ open: true, initial: t, type: t.type })} />) : <Empty title="ยังไม่มีรายการ" text="แตะเพิ่มรายรับหรือรายจ่ายด้านบน" />}
      </Card>

      <TxForm open={form.open} onClose={() => setForm({ ...form, open: false, initial: null })} initial={form.initial} presetType={form.type} />
    </div>
  );
}
