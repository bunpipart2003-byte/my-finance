import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Bell, CalendarDays, ChartPie, Check, ChevronRight, Eye, EyeOff, Flame, Minus, Plus, Receipt, Settings as Gear, Sparkles, Target } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Card, ChartEmpty, Empty, Money, Progress } from '../components/ui';
import { XpBar } from '../components/GameBits';
import { Mascot, type Mood } from '../components/Mascot';
import { GoalImage } from '../components/GoalImage';
import { Avatar } from '../components/Avatar';
import { RecurringCard } from '../components/RecurringCard';
import { HealthCard } from './Health';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { budgetUsage, cashBalance, debtStats, savingsBalance, totals, txMonthKey, upcomingEvents } from '../lib/calc';
import { clsx, fmtDate, monthKey, shiftMonth } from '../lib/format';
import { catName } from '../lib/selectors';
import { thaiError } from '../lib/supabase';
import { missionClaimed } from '../lib/game';
import { useClaimMission, useGameState } from '../lib/useGame';
import type { Transaction, TxType } from '../lib/types';

const PIE = ['#10b981', '#f59e0b', '#0ea5e9', '#8b5cf6', '#f43f5e', '#14b8a6', '#f97316', '#a8a29e'];
const tip = { borderRadius: 14, border: '1px solid #efe7d6', background: '#fffdf8', color: '#1f2937', fontSize: 13 };

export function Dashboard() {
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const nav = useNavigate();
  const g = useGameState();
  const claim = useClaimMission();
  const [form, setForm] = useState<{ open: boolean; initial: Transaction | null; type: TxType }>({ open: false, initial: null, type: 'expense' });
  const hide = !!data.profile?.hide_amounts;
  const m = monthKey(new Date());

  const s = useMemo(() => {
    const mt = data.transactions.filter((t) => txMonthKey(t.occurred_at) === m);
    const month = totals(mt);
    const debts = data.debts.map((d) => debtStats(d, data.debtPayments));
    const debtLeft = debts.reduce((a, x) => a + x.remaining, 0);
    const cats = new Map<string, number>();
    for (const t of mt.filter((x) => x.type === 'expense')) cats.set(catName(data, t), (cats.get(catName(data, t)) ?? 0) + Number(t.amount));
    const catList = [...cats.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const chart = Array.from({ length: 6 }, (_, i) => shiftMonth(m, i - 5)).map((k) => {
      const t = totals(data.transactions.filter((x) => txMonthKey(x.occurred_at) === k));
      return { name: new Date(k + '-01T00:00').toLocaleDateString('th-TH', { month: 'short' }), รายรับ: t.income, รายจ่าย: t.expense };
    });
    const goals = data.savingsGoals.map((goal) => ({ goal, bal: savingsBalance(goal.id, data.savingsTx) }));
    return { balance: cashBalance(data), month, debtLeft, catList, chart, goals, upcoming: upcomingEvents(data, 7), budgets: budgetUsage(m, data.budgets, data.transactions).filter((b) => b.state !== 'ok') };
  }, [data, m]);

  const daily = g.missions.filter((x) => x.scope === 'daily');
  const dailyDone = daily.filter((x) => x.progress >= x.goal).length;
  const hour = new Date().getHours();
  const [mood, say]: [Mood, string] = !data.transactions.length ? ['happy', 'สวัสดี! ผมชื่อกล้า มาเริ่มจดรายการแรกกันนะ']
    : g.ready && dailyDone === daily.length ? ['cheer', 'ภารกิจวันนี้ครบแล้ว เก่งมาก!']
    : s.month.income > 0 && s.month.net < 0 ? ['worried', 'เดือนนี้จ่ายเกินรายรับแล้ว ลองดูหมวดที่ใช้เยอะกัน']
    : g.streak.doneToday ? ['happy', g.streak.current > 1 ? `ต่อสตรีกได้ ${g.streak.current} วันติดแล้ว!` : 'วันนี้จดแล้ว ดีมาก!']
    : hour >= 21 ? ['sleepy', 'ก่อนนอน จดรายการวันนี้สักนิดไหม']
    : ['encourage', g.streak.current > 0 ? `จดวันนี้เพื่อรักษาสตรีก ${g.streak.current} วัน` : 'จดรายการวันนี้ เริ่มสตรีกใหม่กัน'];

  const unread = data.notifications.filter((n) => !n.read_at).length;
  async function toggleHide() { try { await saveProfile({ hide_amounts: !hide }); } catch (e) { toast(thaiError(e), 'err'); } }
  const fmtV = (v: number) => (hide ? '••••' : v.toLocaleString('th-TH'));
  const iconBtn = 'press grid h-11 w-11 place-items-center rounded-full bg-white text-neutral-600 ring-1 ring-black/5 dark:bg-ink-800 dark:text-neutral-300 dark:ring-white/5';

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2 pt-2">
        <Link to="/profile" aria-label="โปรไฟล์"><Avatar size={46} /></Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-neutral-500">สวัสดี {data.profile?.display_name ?? ''}</p>
          <h1 className="font-round text-2xl font-semibold text-brand-700 dark:text-brand-300">MY FINANCE</h1>
        </div>
        <Link to="/rewards" className="press flex h-11 items-center gap-1 rounded-full bg-amber-50 px-3 font-game font-extrabold text-amber-600 ring-1 ring-amber-200/60 dark:bg-amber-500/10 dark:ring-amber-500/20" aria-label={`สตรีก ${g.streak.current} วัน`}>
          <Flame size={18} className={g.streak.doneToday ? 'fill-amber-400' : ''} />{g.streak.current}
        </Link>
        <button onClick={toggleHide} className={iconBtn} aria-label={hide ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}>{hide ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        <Link to="/notifications" className={`${iconBtn} relative`} aria-label="การแจ้งเตือน">
          <Bell size={19} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </Link>
        <Link to="/settings" className={iconBtn} aria-label="ตั้งค่า"><Gear size={19} /></Link>
      </header>

      {/* ยอดเงินคงเหลือ */}
      <section className="neon p-5 animate-rise">
        <p className="text-sm text-neutral-500">เงินคงเหลือ</p>
        <p className="mt-0.5 font-game text-[42px] font-black leading-tight tracking-tight text-neutral-900 dark:text-white"><Money value={s.balance} animate /> <span className="text-lg font-bold text-neutral-400">฿</span></p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-[13px]">
          <Stat label="รายรับเดือนนี้" value={s.month.income} cls="bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300" />
          <Stat label="รายจ่ายเดือนนี้" value={s.month.expense} cls="bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300" />
          <Stat label="หนี้คงเหลือ" value={s.debtLeft} cls="bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300" onClick={() => nav('/debts')} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={() => setForm({ open: true, initial: null, type: 'income' })} className="chunky flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 font-semibold text-white"><Plus size={20} />รายรับ</button>
          <button onClick={() => setForm({ open: true, initial: null, type: 'expense' })} className="chunky flex h-13 items-center justify-center gap-2 rounded-2xl bg-white py-3.5 font-semibold text-neutral-800 ring-1 ring-black/10 dark:bg-ink-700 dark:text-white dark:ring-white/10"><Minus size={20} />รายจ่าย</button>
        </div>
      </section>

      <HealthCard />

      <Link to="/assistant" className="neon flex items-center gap-3 p-4 press">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10"><Sparkles size={22} /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">ถามน้องกล้า (AI)</span><span className="block text-xs text-neutral-500">ถามเรื่องเงิน หรือแนบรูปใบเสร็จ/PDF ให้อ่าน</span></span>
        <ChevronRight size={18} className="text-neutral-400" />
      </Link>

      <RecurringCard />

      {(new Date().getDate() >= 26 || new Date().getDate() <= 7) && data.transactions.length > 0 && (
        <Link to="/summary" className="neon flex items-center gap-3 p-4">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10"><ChartPie size={22} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{new Date().getDate() <= 7 ? 'สรุปเดือนที่แล้วพร้อมแล้ว' : 'ดูสรุปเดือนนี้'}</span><span className="block text-xs text-neutral-500">ใช้เงินไปกับอะไร เทียบกับเดือนก่อน</span></span>
          <ChevronRight size={18} className="text-neutral-400" />
        </Link>
      )}

      {/* มาสคอตและภารกิจวันนี้ */}
      <section className="neon p-4 animate-rise">
        <div className="flex items-center gap-3">
          <Mascot mood={mood} size={78} className="flex-none" />
          <div className="min-w-0 flex-1">
            <p className="rounded-2xl rounded-tl-md bg-cream-100 px-3 py-2 text-sm dark:bg-ink-700">{say}</p>
            <Link to="/rewards" className="mt-2 flex items-center gap-2">
              <span className="grid h-7 min-w-7 place-items-center rounded-lg bg-brand-500 px-1.5 font-game text-sm font-black text-white">{g.level.level}</span>
              <div className="flex-1"><XpBar pct={g.level.pct} /></div>
              <span className="font-game text-xs font-bold text-neutral-500">{g.level.into}/{g.level.need}</span>
            </Link>
          </div>
        </div>
        {g.ready && (
          <div className="mt-3 space-y-2 border-t border-black/5 pt-3 dark:border-white/5">
            <div className="flex items-center justify-between"><p className="font-semibold">ภารกิจวันนี้</p><span className="text-xs text-neutral-500">{dailyDone}/{daily.length} สำเร็จ</span></div>
            {daily.map((mi) => {
              const done = mi.progress >= mi.goal, got = missionClaimed(data, mi);
              return (
                <div key={mi.code} className="flex items-center gap-3">
                  <span className={clsx('grid h-8 w-8 flex-none place-items-center rounded-full', got ? 'bg-brand-500 text-white' : done ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/15' : 'bg-cream-200 text-neutral-400 dark:bg-ink-700')}>{got || done ? <Check size={16} strokeWidth={3} /> : <span className="font-game text-xs font-bold">{mi.progress}/{mi.goal}</span>}</span>
                  <span className={clsx('min-w-0 flex-1 truncate text-sm', got && 'text-neutral-400 line-through')}>{mi.title}</span>
                  {got ? <span className="font-game text-xs font-bold text-brand-600">+{mi.xp}</span>
                    : done ? <button onClick={() => claim(mi)} className="chunky rounded-xl bg-amber-400 px-3 py-1.5 font-game text-xs font-black text-amber-950">รับ +{mi.xp}</button>
                    : <span className="font-game text-xs font-bold text-neutral-400">+{mi.xp} XP</span>}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* สรุปการเงิน */}
      <Card>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">สรุปการเงิน</h2><Link to="/reports" className="flex items-center text-sm font-medium text-brand-600 dark:text-brand-300">รายงาน<ChevronRight size={16} /></Link></div>
        <div className="h-40">
          {s.chart.every((c) => !c.รายรับ && !c.รายจ่าย) ? <ChartEmpty text="กราฟ 6 เดือนจะขึ้นเมื่อเริ่มบันทึก" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.chart} margin={{ left: 0, right: 0, top: 4 }} barGap={3}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={CURSOR} formatter={fmtV} contentStyle={tip} />
                <Bar dataKey="รายรับ" fill="#10b981" radius={[8, 8, 8, 8]} maxBarSize={18} /><Bar dataKey="รายจ่าย" fill="#fda4af" radius={[8, 8, 8, 8]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="mt-1 flex gap-4 text-xs text-neutral-500"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-brand-500" />รายรับ</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose-300" />รายจ่าย</span></div>
        {s.catList.length > 0 && (
          <div className="mt-4 flex items-center gap-3 border-t border-black/5 pt-4 dark:border-white/5">
            <div className="h-28 w-28 flex-none">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={s.catList} dataKey="value" innerRadius="64%" outerRadius="100%" paddingAngle={3} cornerRadius={6} stroke="none">{s.catList.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie></PieChart></ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {s.catList.slice(0, 4).map((c, i) => (
                <li key={c.name} className="flex items-center gap-2"><i className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: PIE[i % PIE.length] }} /><span className="flex-1 truncate">{c.name}</span><span className="font-game font-bold text-neutral-500">{Math.round((c.value / s.month.expense) * 100)}%</span></li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* เป้าหมายเงินออม */}
      <section>
        <div className="mb-2 flex items-center justify-between px-1"><h2 className="font-semibold">เป้าหมายเงินออม</h2><Link to="/goals" className="flex items-center text-sm font-medium text-brand-600 dark:text-brand-300">ทั้งหมด<ChevronRight size={16} /></Link></div>
        {s.goals.length === 0 ? (
          <Card onClick={() => nav('/goals')}><div className="flex items-center gap-3"><GoalImage className="h-12 w-12" /><span className="text-sm">ยังไม่มีเป้าหมาย แตะเพื่อตั้งเป้าหมายแรก</span></div></Card>
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {s.goals.map(({ goal, bal }) => {
              const pct = (bal / Number(goal.target_amount)) * 100;
              return (
                <button key={goal.id} onClick={() => nav(`/goals/${goal.id}`)} className="neon w-48 flex-none snap-start overflow-hidden text-left">
                  <GoalImage image={goal.image} className="h-24 w-full" rounded="rounded-none" />
                  <div className="p-3">
                    <p className="truncate font-semibold">{goal.name}</p>
                    <p className="mb-2 text-xs text-neutral-500"><Money value={bal} /> / <Money value={goal.target_amount} /></p>
                    <Progress value={pct} />
                    <p className="mt-1 text-right font-game text-xs font-bold text-brand-600">{Math.round(Math.min(100, pct))}%</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {(s.upcoming.length > 0 || s.budgets.length > 0) && (
        <Card>
          <h2 className="mb-2 font-semibold">ต้องติดตาม</h2>
          <ul className="space-y-2 text-sm">
            {s.upcoming.map((e) => (
              <li key={e.kind + e.refId + e.date} className="flex justify-between gap-2"><span>{e.title} <span className="text-neutral-500">· {e.inDays === 0 ? 'วันนี้' : e.inDays === 1 ? 'พรุ่งนี้' : fmtDate(e.date, { day: 'numeric', month: 'short' })}</span></span>{e.amount ? <Money value={e.amount} className="font-semibold" /> : null}</li>
            ))}
            {s.budgets.map((b) => <li key={b.budget.id} className={b.state === 'over' ? 'text-rose-600' : 'text-amber-600'}>{b.budget.expense_category_id ? data.expenseCategories.find((c) => c.id === b.budget.expense_category_id)?.name : 'งบรวม'} ใช้ไป {Math.round(b.pct)}% ของงบ</li>)}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-2">
        {[{ to: '/budgets', label: 'งบประมาณ', icon: Target, c: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10' }, { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, c: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10' }, { to: '/bills', label: 'บิลประจำ', icon: Receipt, c: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10' }, { to: '/summary', label: 'สรุปเดือน', icon: ChartPie, c: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10' }].map(({ to, label, icon: Icon, c }) => (
          <Link key={to} to={to} className="neon flex flex-col items-center gap-1.5 py-3 text-xs font-semibold"><span className={`grid h-10 w-10 place-items-center rounded-2xl ${c}`}><Icon size={20} /></span>{label}</Link>
        ))}
      </div>

      <Card>
        <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">รายการล่าสุด</h2><Link to="/transactions" className="text-sm font-medium text-brand-600 dark:text-brand-300">ดูทั้งหมด</Link></div>
        {data.transactions.length ? data.transactions.slice(0, 5).map((t) => <TxRow key={t.id} t={t} onClick={() => setForm({ open: true, initial: t, type: t.type })} />) : <Empty title="ยังไม่มีรายการ" text="แตะปุ่มรายรับหรือรายจ่ายด้านบน" />}
      </Card>

      <TxForm open={form.open} onClose={() => setForm({ ...form, open: false, initial: null })} initial={form.initial} presetType={form.type} />
    </div>
  );
}

function Stat({ label, value, cls, onClick }: { label: string; value: number; cls: string; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div';
  return <C onClick={onClick} className={`rounded-2xl p-2.5 text-left ${cls}`}><p className="opacity-80">{label}</p><p className="font-game font-extrabold"><Money value={value} animate /></p></C>;
}
