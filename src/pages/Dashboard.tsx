import { Children, createContext, isValidElement, useContext, useEffect, useRef } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { investTotals, loadHoldings } from '../lib/investments';
import { spendable } from '../lib/spendable';
import { saveHomeLayout, useHomeLayout, type HomeLayout } from '../lib/homeLayout';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Bell, CalendarDays, ChartPie, Check, ChevronRight, CreditCard, Eye, EyeOff, Flame, GripVertical, Maximize2, Minimize2, Minus, Plus, LineChart, Sparkles, Target, WalletCards } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Card, ChartEmpty, Empty, Money, Progress } from '../components/ui';
import { XpBar } from '../components/GameBits';
import { Mascot, type Mood } from '../components/Mascot';
import { MediaLayer, useCardMedia } from '../components/Media';
import { GoalImage } from '../components/GoalImage';
import { Avatar } from '../components/Avatar';
import { RecurringCard } from '../components/RecurringCard';
import { HealthCard } from './Health';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { budgetUsage, cashBalance, debtStats, netWorth, savingsBalance, totals, txMonthKey, upcomingEvents } from '../lib/calc';
import { clsx, fmtDate, monthKey, shiftMonth } from '../lib/format';
import { catName } from '../lib/selectors';
import { thaiError } from '../lib/supabase';
import { missionClaimed } from '../lib/game';
import { useClaimMission, useGameState } from '../lib/useGame';
import type { Transaction, TxType } from '../lib/types';
import { useCharacter } from '../context/CharacterContext';

const PIE = ['rgb(var(--b-400))', '#fb923c', '#6ee7b7', '#c4b5fd', '#fb7185', '#fde68a', 'rgb(var(--b-200))', '#b8c9dc'];
const tip = { borderRadius: 14, border: '1px solid rgb(var(--b-400) / .3)', background: 'rgb(var(--tip-bg))', color: 'rgb(var(--tip-fg))', fontSize: 13 };

export function Dashboard() {
  const { data, saveProfile, walletReady } = useData();
  const { toast } = useUi();
  const nav = useNavigate();
  const g = useGameState();
  const ch = useCharacter();
  const layout = useHomeLayout();
  // การ์ดยอดเงินแบบแตะสลับ: เงินคงเหลือ / ทรัพย์สินสุทธิ / สุทธิรวมการลงทุน (ตัวเลขมาจากสูตรเดิม ไม่คำนวณใหม่)
  const [view, setView] = useState(0);
  const missionFrame = useCardMedia('card_home_mission'), otherFrame = useCardMedia('card_home_other');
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
  const nw = useMemo(() => netWorth(data), [data]);
  const sp = useMemo(() => spendable(data), [data]);
  const inv = investTotals(loadHoldings(data.profile?.id)).value;
  const views = [
    { label: 'เงินคงเหลือ', value: s.balance },
    { label: 'ทรัพย์สินสุทธิ', value: nw.net },
    ...(inv > 0 ? [{ label: 'สุทธิรวมการลงทุน', value: nw.net + inv }] : []),
  ];
  if (view >= views.length) setView(0);

  const daily = g.missions.filter((x) => x.scope === 'daily');
  const dailyDone = daily.filter((x) => x.progress >= x.goal).length;
  const hour = new Date().getHours();
  const [mood, say]: [Mood, string] = !data.transactions.length ? ['happy', ch.front || ch.side ? `สวัสดี! ${ch.name} เอง มาเริ่มจดรายการแรกกันนะ` : 'สวัสดี! มาเริ่มจดรายการแรกกันนะ']
    : g.ready && dailyDone === daily.length ? ['cheer', 'ภารกิจวันนี้ครบแล้ว เก่งมาก!']
    : s.month.income > 0 && s.month.net < 0 ? ['worried', 'เดือนนี้จ่ายเกินรายรับแล้ว ลองดูหมวดที่ใช้เยอะกัน']
    : g.streak.doneToday ? ['happy', g.streak.current > 1 ? `ต่อสตรีกได้ ${g.streak.current} วันติดแล้ว!` : 'วันนี้จดแล้ว ดีมาก!']
    : hour >= 21 ? ['sleepy', 'ก่อนนอน จดรายการวันนี้สักนิดไหม']
    : ['encourage', g.streak.current > 0 ? `จดวันนี้เพื่อรักษาสตรีก ${g.streak.current} วัน` : 'จดรายการวันนี้ เริ่มสตรีกใหม่กัน'];

  const unread = data.notifications.filter((n) => !n.read_at).length;
  async function toggleHide() { try { await saveProfile({ hide_amounts: !hide }); } catch (e) { toast(thaiError(e), 'err'); } }
  const fmtV = (v: number) => (hide ? '••••' : v.toLocaleString('th-TH'));
  const iconBtn = 'press grid h-10 w-10 flex-none place-items-center rounded-full bg-white text-neutral-600 ring-1 ring-black/5 dark:bg-ink-800 dark:text-neutral-300 dark:ring-white/5';

  return (
    <HomeCtx.Provider value={layout}>
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-2 pt-1">
        <Link to="/profile" aria-label="โปรไฟล์" className="flex-none"><Avatar size={42} /></Link>
        <Mascot mood="happy" view="front" size={40} still spot="header" className="flex-none" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] text-neutral-500">สวัสดี {data.profile?.display_name ?? ''}</p>
          <h1 className="truncate font-round text-lg font-semibold text-brand-700 dark:text-brand-300">MY FINANCE</h1>
        </div>
        <Link to="/rewards" className="press flex h-10 flex-none items-center gap-1 rounded-full bg-amber-50 px-2.5 font-game text-sm font-extrabold text-amber-600 ring-1 ring-amber-200/60 dark:bg-amber-500/10 dark:ring-amber-500/20" aria-label={`สตรีก ${g.streak.current} วัน`}>
          <Flame size={18} className={g.streak.doneToday ? 'fill-amber-400' : ''} />{g.streak.current}
        </Link>
        <button onClick={toggleHide} className={iconBtn} aria-label={hide ? 'แสดงยอดเงิน' : 'ซ่อนยอดเงิน'}>{hide ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        <Link to="/notifications" className={`${iconBtn} relative`} aria-label="การแจ้งเตือน">
          <Bell size={19} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">{unread}</span>}
        </Link>
        <Link to="/assistant" className={iconBtn} aria-label="ผู้ช่วย AI"><Sparkles size={19} /></Link>
      </header>

      {/* ยอดเงินคงเหลือ */}
      <section className="balance-card overflow-hidden p-5 animate-rise">
        <MediaLayer slot="home_hero" tone="dark" />
        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setView((v) => (v + 1) % views.length)} className="flex items-center gap-2 text-sm font-medium text-white/75" aria-label="สลับยอดที่แสดง">
              {views[view].label}
              <span className="flex gap-1" aria-hidden="true">{views.map((_, i) => <i key={i} className={`h-1.5 rounded-full transition-all ${i === view ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`} />)}</span>
            </button>
            {walletReady && data.wallets.length > 1 && <Link to="/wallets" className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/85 ring-1 ring-white/10">{data.wallets.filter((w) => !w.archived).length} บัญชี</Link>}
          </div>
          <p className="num mt-1 text-[44px] font-extrabold leading-none tracking-tight" onClick={() => setView((v) => (v + 1) % views.length)}><Money key={view} value={views[view].value} animate /><span className="ml-1.5 text-xl font-semibold text-white/60">฿</span></p>
          <div className="mt-5 grid grid-cols-3 gap-2 text-[12.5px]">
            <Stat label="รายรับเดือนนี้" value={s.month.income} cls="balance-chip text-mint-300" />
            <Stat label="รายจ่ายเดือนนี้" value={s.month.expense} cls="balance-chip text-orange-200" />
            <Stat label="หนี้คงเหลือ" value={s.debtLeft} cls="balance-chip text-rose-200" onClick={() => nav('/debts')} />
          </div>
          {sp.reserved > 0 && (
            <Link to="/forecast" className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-white/10 px-3 py-2 text-[12.5px] ring-1 ring-white/10">
              <span className="text-white/75">ใช้ได้จริงถึงสิ้นเดือน<span className="block text-[11px] text-white/55">กันไว้จ่ายบิลและหนี้ <Money value={sp.reserved} /> บาท</span></span>
              <Money value={sp.free} className={clsx('num text-base font-bold', sp.free < 0 ? 'text-rose-200' : 'text-white')} />
            </Link>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button onClick={() => setForm({ open: true, initial: null, type: 'income' })} className="btn-primary press flex items-center justify-center gap-1.5 rounded-2xl py-3.5 font-semibold"><Plus size={19} />รายรับ</button>
            <button onClick={() => setForm({ open: true, initial: null, type: 'expense' })} className="press flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-3.5 font-semibold text-white ring-1 ring-white/20"><Minus size={20} />รายจ่าย</button>
            <button onClick={() => nav('/debts?new=1')} className="press flex items-center justify-center gap-1.5 rounded-2xl bg-white/10 py-3.5 font-semibold text-white ring-1 ring-white/20"><CreditCard size={18} />หนี้</button>
          </div>
        </div>
      </section>

      <Secs>
      <Sec id="mission">
      {/* มาสคอตและภารกิจวันนี้ */}
      <section className={clsx('neon p-4 animate-rise', missionFrame.cls)}>{missionFrame.layer}
        <div className="flex items-center gap-3">
          <Mascot mood={mood} view="front" size={76} spot="home" className="flex-none" />
          <div className="min-w-0 flex-1">
            <p className="rounded-2xl rounded-tl-md bg-cream-100 px-3 py-2 text-sm dark:bg-ink-700">{(ch.front || ch.side) && <b className="mr-1 text-brand-700 dark:text-brand-300">{ch.name}:</b>}{say}</p>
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
      </Sec>

      <Sec id="recurring">
      <RecurringCard />
      </Sec>

      <Sec id="health">
      <HealthCard />
      </Sec>



      <Sec id="summary">
      {(new Date().getDate() >= 26 || new Date().getDate() <= 7) && data.transactions.length > 0 && (
        <Link to="/summary" className={clsx('neon flex items-center gap-3 p-4', otherFrame.cls)}>{otherFrame.layer}
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10"><ChartPie size={22} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{new Date().getDate() <= 7 ? 'สรุปเดือนที่แล้วพร้อมแล้ว' : 'ดูสรุปเดือนนี้'}</span><span className="block text-xs text-neutral-500">ใช้เงินไปกับอะไร เทียบกับเดือนก่อน</span></span>
          <ChevronRight size={18} className="text-neutral-400" />
        </Link>
      )}
      </Sec>


      <Sec id="chart">
      {/* สรุปการเงิน */}
      <Card media="card_home_other">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">สรุปการเงิน</h2><Link to="/reports" className="flex items-center text-sm font-medium text-brand-600 dark:text-brand-300">รายงาน<ChevronRight size={16} /></Link></div>
        <div className="h-40">
          {s.chart.every((c) => !c.รายรับ && !c.รายจ่าย) ? <ChartEmpty text="กราฟ 6 เดือนจะขึ้นเมื่อเริ่มบันทึก" /> : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.chart} margin={{ left: 0, right: 0, top: 4 }} barGap={3}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={CURSOR} formatter={fmtV} contentStyle={tip} />
                <Bar isAnimationActive={chartAnim()} dataKey="รายรับ" fill="var(--income)" radius={[8, 8, 8, 8]} maxBarSize={18} /><Bar isAnimationActive={chartAnim()} dataKey="รายจ่าย" fill="var(--expense)" radius={[8, 8, 8, 8]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="mt-1 flex gap-4 text-xs text-neutral-500"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-brand-500" />รายรับ</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose-300" />รายจ่าย</span></div>
        {s.catList.length > 0 && (
          <div className="mt-4 flex items-center gap-3 border-t border-black/5 pt-4 dark:border-white/5">
            <div className="h-28 w-28 flex-none">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={chartAnim()} data={s.catList} dataKey="value" innerRadius="64%" outerRadius="100%" paddingAngle={3} cornerRadius={6} stroke="none">{s.catList.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie></PieChart></ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {s.catList.slice(0, 4).map((c, i) => (
                <li key={c.name} className="flex items-center gap-2"><i className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: PIE[i % PIE.length] }} /><span className="flex-1 truncate">{c.name}</span><span className="font-game font-bold text-neutral-500">{Math.round((c.value / s.month.expense) * 100)}%</span></li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      </Sec>

      <Sec id="goals">
      {/* เป้าหมายเงินออม */}
      <section>
        <div className="mb-2 flex items-center justify-between px-1"><h2 className="font-semibold">เป้าหมายเงินออม</h2><Link to="/goals" className="flex items-center text-sm font-medium text-brand-600 dark:text-brand-300">ทั้งหมด<ChevronRight size={16} /></Link></div>
        {s.goals.length === 0 ? (
          <Card onClick={() => nav('/goals')}><div className="flex items-center gap-3"><GoalImage className="h-12 w-12" /><span className="text-sm">ยังไม่มีเป้าหมาย แตะเพื่อตั้งเป้าหมายแรก</span></div></Card>
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0 lg:pb-0">
            {s.goals.map(({ goal, bal }) => {
              const pct = (bal / Number(goal.target_amount)) * 100;
              return (
                <button key={goal.id} onClick={() => nav(`/goals/${goal.id}`)} className="neon w-48 flex-none snap-start overflow-hidden text-left lg:w-auto">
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
      </Sec>

      <Sec id="upcoming">
      {(s.upcoming.length > 0 || s.budgets.length > 0) && (
        <Card media="card_home_other">
          <h2 className="mb-2 font-semibold">ต้องติดตาม</h2>
          <ul className="space-y-2 text-sm">
            {s.upcoming.map((e) => (
              <li key={e.kind + e.refId + e.date} className="flex justify-between gap-2"><span>{e.title} <span className="text-neutral-500">· {e.inDays === 0 ? 'วันนี้' : e.inDays === 1 ? 'พรุ่งนี้' : fmtDate(e.date, { day: 'numeric', month: 'short' })}</span></span>{e.amount ? <Money value={e.amount} className="font-semibold" /> : null}</li>
            ))}
            {s.budgets.map((b) => <li key={b.budget.id} className={b.state === 'over' ? 'text-rose-600' : 'text-amber-600'}>{b.budget.expense_category_id ? data.expenseCategories.find((c) => c.id === b.budget.expense_category_id)?.name : 'งบรวม'} ใช้ไป {Math.round(b.pct)}% ของงบ</li>)}
          </ul>
        </Card>
      )}
      </Sec>

      <Sec id="tools">
      <div className="grid grid-cols-4 gap-2">
        {[{ to: '/wallets', label: 'บัญชี', icon: WalletCards, c: 'tool-icon' }, { to: '/forecast', label: 'คาดการณ์', icon: LineChart, c: 'tool-icon' }, { to: '/budgets', label: 'งบประมาณ', icon: Target, c: 'tool-icon' }, { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays, c: 'tool-icon' }].map(({ to, label, icon: Icon, c }) => (
          <Link key={to} to={to} className="neon flex flex-col items-center gap-1.5 py-3 text-xs font-semibold"><span className={`grid h-10 w-10 place-items-center rounded-2xl ${c}`}><Icon size={20} /></span>{label}</Link>
        ))}
      </div>
      </Sec>

      <Sec id="recent">
      <Card media="card_home_other">
        <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">รายการล่าสุด</h2><Link to="/transactions" className="text-sm font-medium text-brand-600 dark:text-brand-300">ดูทั้งหมด</Link></div>
        {data.transactions.length ? data.transactions.slice(0, 8).map((t, i) => <div key={t.id} className={i >= 5 ? 'hidden lg:block' : undefined}><TxRow t={t} onClick={() => setForm({ open: true, initial: t, type: t.type })} /></div>) : <Empty title="ยังไม่มีรายการ" text="แตะปุ่มรายรับหรือรายจ่ายด้านบน" />}
      </Card>
      </Sec>
      <Sec id="budgetsWide">
      <Card>
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">งบประมาณเดือนนี้</h2><Link to="/budgets" className="flex items-center text-sm font-medium text-brand-600 dark:text-brand-300">จัดการ <ChevronRight size={16} /></Link></div>
        {s.budgets.length ? (
          <div className="space-y-3">
            {s.budgets.slice(0, 6).map((u) => (
              <div key={u.budget.id}>
                <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate">{u.budget.expense_category_id ? data.expenseCategories.find((c) => c.id === u.budget.expense_category_id)?.name ?? 'หมวดหมู่' : 'งบรวม'}</span><span className="num flex-none text-neutral-500"><Money value={u.spent} /> / <Money value={u.budget.amount} /></span></div>
                <Progress value={u.pct} tone={u.state === 'over' ? 'over' : u.state === 'warn' ? 'warn' : 'brand'} />
              </div>
            ))}
          </div>
        ) : <p className="py-2 text-sm text-neutral-500">ยังไม่ได้ตั้งงบเดือนนี้ <Link to="/budgets" className="font-medium text-brand-600 dark:text-brand-300">ตั้งงบประมาณ</Link></p>}
      </Card>
      </Sec>
      </Secs>

      <TxForm open={form.open} onClose={() => setForm({ ...form, open: false, initial: null })} initial={form.initial} presetType={form.type} />
    </div>
    </HomeCtx.Provider>
  );
}

/** ส่วนของหน้าหลักที่ผู้ใช้ซ่อนหรือย้ายลำดับได้ (ตั้งค่าใน ตั้งค่า > ปรับแต่งหน้าหลัก) */
const HomeCtx = createContext<HomeLayout>({ order: [], hidden: [] });
function Sec({ id, children }: { id: string; children: React.ReactNode }) {
  const l = useContext(HomeCtx);
  if (l.hidden.includes(id)) return null;
  return <div data-sec={id} className="flex flex-col gap-4 empty:hidden">{children}</div>;
}
function useCols() {
  const q = () => (typeof window === 'undefined' ? 1 : window.matchMedia('(min-width: 1536px)').matches ? 3 : window.matchMedia('(min-width: 1024px)').matches ? 2 : 1);
  const [n, setN] = useState(q);
  useEffect(() => { const f = () => setN(q()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return n;
}
/** เรียงส่วนต่าง ๆ ตามลำดับที่ผู้ใช้ตั้งไว้ มือถือเป็นคอลัมน์เดียว
 *  จอคอม: ซ่อนปุ่มลัด 4 ปุ่ม (มีในเมนูด้านซ้ายแล้ว) และเพิ่มการ์ดงบประมาณเดือนนี้
 *  จอคอมแบ่ง 2 คอลัมน์ (จอกว้างมาก 3 คอลัมน์) แบบอิฐก่อ: วัดความสูงจริงของแต่ละส่วน แล้วให้ตารางวางต่อกันโดยไม่ทิ้งช่องว่าง
 *  (ไม่ย้ายส่วนข้ามกล่อง จึงไม่โหลดกราฟใหม่) */
function Secs({ children }: { children: React.ReactNode }) {
  const l = useContext(HomeCtx);
  const n = useCols();
  const box = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const idx = (id: string) => { const i = l.order.indexOf(id); return i < 0 ? 99 : i; };
  const kids = (Children.toArray(children).filter(isValidElement) as React.ReactElement<{ id: string }>[])
    .filter((k) => !l.hidden.includes(k.props.id) && (n < 2 ? k.props.id !== 'budgetsWide' : k.props.id !== 'tools'))
    .sort((a, b) => idx(a.props.id) - idx(b.props.id));
  const wide = l.wide ?? [];
  useEffect(() => {
    if (n < 2 || !box.current) return;
    const measure = () => {
      const next: Record<string, number> = {};
      box.current?.querySelectorAll<HTMLElement>(':scope > [data-wrap]').forEach((el) => { const inner = el.querySelector<HTMLElement>('[data-sec]'); next[el.dataset.wrap!] = inner ? inner.offsetHeight : 0; });
      setH((cur) => (Object.keys(next).every((k) => cur[k] === next[k]) && Object.keys(cur).length === Object.keys(next).length ? cur : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    box.current.querySelectorAll(':scope > [data-wrap] [data-sec]').forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [n, kids.length, l.order.join(','), wide.join(',')]);
  // จอคอม: ลากการ์ดสลับที่ และกดขยายเต็มแถว (จำไว้ในเครื่อง)
  const move = (from: string, to: string) => {
    if (from === to) return;
    const order = l.order.filter((x) => x !== from);
    order.splice(order.indexOf(to), 0, from);
    saveHomeLayout({ ...l, order });
  };
  const toggleWide = (id: string) => saveHomeLayout({ ...l, wide: wide.includes(id) ? wide.filter((x) => x !== id) : [...wide, id] });
  if (n < 2) return <div className="flex flex-col gap-4">{kids.map((k) => <div key={k.props.id} data-wrap={k.props.id}>{k}</div>)}</div>;
  const ROW = 4, GAP = 16;
  return (
    <div ref={box} className={clsx('grid grid-flow-row-dense items-start gap-x-4', n === 3 ? 'grid-cols-3' : 'grid-cols-2')} style={{ gridAutoRows: `${ROW}px` }}>
      {kids.map((k) => {
        const id = k.props.id, hh = h[id] ?? 0, isWide = wide.includes(id);
        return (
          <div key={id} data-wrap={id}
            className={clsx('group relative min-w-0 rounded-[26px] transition-shadow', drag === id && 'opacity-50', over === id && drag && drag !== id && 'ring-2 ring-brand-400')}
            style={{ gridRowEnd: `span ${hh ? Math.ceil((hh + GAP) / ROW) : 1}`, gridColumn: isWide ? '1 / -1' : undefined }}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(id); } }}
            onDragLeave={() => setOver((o) => (o === id ? null : o))}
            onDrop={(e) => { e.preventDefault(); if (drag) move(drag, id); setDrag(null); setOver(null); }}>
            {k}
            <div className="pointer-events-none absolute -top-3 right-4 z-20 flex gap-1 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100">
              <button type="button" onClick={() => toggleWide(id)} className="grid h-7 w-7 place-items-center rounded-lg bg-black/40 text-white backdrop-blur-sm hover:bg-black/60" aria-label={isWide ? 'ย่อการ์ด' : 'ขยายการ์ดเต็มแถว'} title={isWide ? 'ย่อการ์ด' : 'ขยายเต็มแถว'}>{isWide ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button>
              <span draggable onDragStart={(e) => { setDrag(id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); }} onDragEnd={() => { setDrag(null); setOver(null); }}
                className="grid h-7 w-7 cursor-grab place-items-center rounded-lg bg-black/40 text-white backdrop-blur-sm hover:bg-black/60 active:cursor-grabbing" title="ลากเพื่อย้าย" aria-label="ลากเพื่อย้ายการ์ด"><GripVertical size={14} /></span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Stat({ label, value, cls, onClick }: { label: string; value: number; cls: string; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div';
  return <C onClick={onClick} className={`rounded-2xl p-2.5 text-left ${cls}`}><p className="truncate text-white/70">{label}</p><p className="num mt-0.5 font-bold"><Money value={value} animate /></p></C>;
}
