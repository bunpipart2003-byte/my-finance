import { useMemo, useState } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarClock, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Empty, Field, Input, Money, PageHeader, Progress, Seg } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { forecast } from '../lib/forecast';
import { savingsBalance, totals, txMonthKey } from '../lib/calc';
import { fmtDate, money, monthKey, parseAmount, round2, shiftMonth } from '../lib/format';
import type { SalaryPlan } from '../lib/types';

const tip = { borderRadius: 14, border: '1px solid rgb(var(--b-400) / .3)', background: 'rgb(var(--tip-bg))', color: 'rgb(var(--tip-fg))', fontSize: 12 };
const short = (k: string) => fmtDate(k, { day: 'numeric', month: 'short' });

// ---------------------------------------------------------------- คาดการณ์เงินคงเหลือ
export function ForecastPage() {
  const { data } = useData();
  const [days, setDays] = useState<'30' | '60' | '90'>('60');
  const f = useMemo(() => forecast(data, Number(days)), [data, days]);
  const hide = !!data.profile?.hide_amounts;
  if (!data.transactions.length) return <div><PageHeader title="คาดการณ์เงินคงเหลือ" back /><Empty title="ยังไม่มีข้อมูลพอ" text="จดรายรับรายจ่ายสักระยะ แอปจะคาดการณ์จากข้อมูลจริงของคุณ" /></div>;
  const dip = f.low.balance < 0;
  return (
    <div className="space-y-4">
      <PageHeader title="คาดการณ์เงินคงเหลือ" back />
      <Seg value={days} onChange={setDays} options={[{ value: '30', label: '30 วัน' }, { value: '60', label: '60 วัน' }, { value: '90', label: '90 วัน' }]} />
      <Card>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="text-xs text-neutral-500">วันนี้</p><p className="num font-semibold"><Money value={f.start} /></p></div>
          <div><p className="text-xs text-neutral-500">ต่ำสุด ({short(f.low.date)})</p><p className={`num font-semibold ${dip ? 'text-rose-500' : ''}`}><Money value={f.low.balance} /></p></div>
          <div><p className="text-xs text-neutral-500">อีก {days} วัน</p><p className="num font-semibold"><Money value={f.end} /></p></div>
        </div>
        <div className="mt-3 h-52">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={f.points} margin={{ left: -8, right: 6, top: 6 }}>
              <defs><linearGradient id="fcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(var(--b-400))" stopOpacity={0.45} /><stop offset="100%" stopColor="rgb(var(--b-400))" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 6" stroke="rgba(128,128,128,.15)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={short} tick={{ fontSize: 11 }} minTickGap={28} stroke="currentColor" opacity={0.5} />
              <YAxis tickFormatter={(v) => (hide ? '' : Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} tick={{ fontSize: 11 }} width={44} stroke="currentColor" opacity={0.5} />
              <ReferenceLine y={0} stroke="#f43f5e" strokeDasharray="4 4" />
              <Tooltip contentStyle={tip} labelFormatter={(l) => fmtDate(String(l), { weekday: 'short', day: 'numeric', month: 'short' })} formatter={(v: number) => [hide ? '••••' : `${money(v)} บาท`, 'คงเหลือ']} />
              <Area isAnimationActive={chartAnim()} type="monotone" dataKey="balance" stroke="rgb(var(--b-400))" strokeWidth={2.2} fill="url(#fcg)" animationDuration={700} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
      {dip && <p className="rounded-2xl bg-rose-500/10 px-3 py-2.5 text-sm text-rose-700 dark:text-rose-200">เงินอาจติดลบประมาณวันที่ {short(f.points.find((p) => p.balance < 0)!.date)} ลองลดรายจ่ายทั่วไปหรือเลื่อนรายการที่ไม่จำเป็น</p>}
      <Card>
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><CalendarClock size={18} className="text-brand-500" />รายการที่จะเกิดขึ้น</h2>
        {f.events.length === 0 ? <p className="text-sm text-neutral-500">ไม่มีบิล ยอดผ่อน หรือวันเงินเดือนในช่วงนี้</p> : (
          <ul className="space-y-2 text-sm">{f.events.slice(0, 12).map((e, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{short(e.date)} · {e.label}</span><Money value={e.amount} sign className={`num font-semibold ${e.amount > 0 ? 'text-brand-600 dark:text-brand-300' : ''}`} /></li>)}</ul>
        )}
        <p className="mt-3 text-xs text-neutral-500">ค่าใช้จ่ายทั่วไปเฉลี่ยวันละ {money(f.dailySpend)} บาท (90 วันล่าสุด ไม่รวมบิล){f.hasSalary ? ` · เงินเดือนประมาณ ${money(f.avgIncome)} บาท จากรายรับเฉลี่ย` : ' · ยังไม่ได้ตั้งวันเงินเดือนเข้าในโปรไฟล์ จึงไม่ได้รวมรายรับ'}</p>
      </Card>
      <p className="px-1 text-xs text-neutral-500">เป็นการประมาณการจากข้อมูลที่จดไว้ ไม่ใช่ยอดจริงในธนาคาร และไม่บันทึกอะไร</p>
    </div>
  );
}

// ---------------------------------------------------------------- เงินสำรองฉุกเฉิน
export function EmergencyPage() {
  const { data, walletReady, create, update, saveProfile } = useData();
  const { toast } = useUi();
  const cur = monthKey(new Date());
  const months = [1, 2, 3].map((k) => shiftMonth(cur, -k)).filter((m) => data.transactions.some((t) => txMonthKey(t.occurred_at) === m));
  const avgExp = months.length ? round2(months.reduce((a, m) => a + totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === m)).expense, 0) / months.length) : 0;
  const debtMonthly = data.debts.reduce((a, d) => a + (Number(d.monthly_payment) || 0), 0);
  const monthlyNeed = round2(avgExp + debtMonthly);
  const [target, setTargetMonths] = useState(String(data.profile?.emergency_months ?? 6));
  const tm = Math.min(24, Math.max(1, Number(target) || 6));
  const goal = data.savingsGoals.find((g) => g.is_emergency) ?? data.savingsGoals.find((g) => /ฉุกเฉิน|emergency/i.test(g.name));
  const have = goal ? savingsBalance(goal.id, data.savingsTx) : 0;
  const need = round2(monthlyNeed * tm);
  const [save12, setSave12] = useState('12');
  const perMonth = need > have ? round2((need - have) / Math.max(1, Number(save12) || 12)) : 0;
  const [busy, setBusy] = useState(false);

  async function makeGoal() {
    setBusy(true);
    try {
      if (goal) {
        await update('savingsGoals', goal.id, { target_amount: need, ...(walletReady ? { is_emergency: true } : {}) });
        toast('อัปเดตเป้าหมายเงินฉุกเฉินแล้ว');
      } else {
        await create('savingsGoals', { name: 'เงินสำรองฉุกเฉิน', target_amount: need, ...(walletReady ? { is_emergency: true } : {}) });
        toast('สร้างเป้าหมายเงินฉุกเฉินแล้ว');
      }
      if (walletReady) await saveProfile({ emergency_months: tm });
    } catch { toast('บันทึกไม่สำเร็จ', 'err'); } finally { setBusy(false); }
  }
  if (!monthlyNeed) return <div><PageHeader title="เงินสำรองฉุกเฉิน" back /><Empty title="ยังไม่มีข้อมูลรายจ่าย" text="จดรายจ่ายครบสักเดือน แอปจะคำนวณเงินสำรองที่ควรมีให้" /></div>;
  const pct = need ? Math.min(100, (have / need) * 100) : 0;
  return (
    <div className="space-y-4">
      <PageHeader title="เงินสำรองฉุกเฉิน" back />
      <Card className="text-center">
        <ShieldCheck size={30} className="mx-auto text-brand-500" />
        <p className="mt-2 text-sm text-neutral-500">ควรมีเงินสำรอง {tm} เดือน</p>
        <p className="num text-3xl font-bold"><Money value={need} /> <span className="text-base font-medium text-neutral-500">บาท</span></p>
        <div className="mt-3"><Progress value={pct} /></div>
        <p className="mt-2 text-sm">{goal ? <>มีแล้ว <b className="num">{money(have)}</b> บาท ในเป้าหมาย "{goal.name}" ({Math.round(pct)}%)</> : 'ยังไม่มีเป้าหมายเงินฉุกเฉิน'}</p>
      </Card>
      <Card className="space-y-3">
        <Field label="อยากมีเงินสำรองกี่เดือน" hint="ทั่วไปแนะนำ 3 ถึง 6 เดือน ถ้ารายได้ไม่แน่นอนควรมี 6 ถึง 12 เดือน"><Input inputMode="numeric" value={target} onChange={(e) => setTargetMonths(e.target.value)} /></Field>
        <p className="text-sm text-neutral-500">คิดจากรายจ่ายเฉลี่ย {money(avgExp)} + ยอดผ่อนหนี้ {money(debtMonthly)} = <b className="num text-neutral-800 dark:text-neutral-100">{money(monthlyNeed)}</b> บาท/เดือน ({months.length} เดือนล่าสุด)</p>
        {need > have && <Field label="อยากเก็บให้ครบภายในกี่เดือน"><Input inputMode="numeric" value={save12} onChange={(e) => setSave12(e.target.value)} /></Field>}
        {need > have && <p className="rounded-2xl bg-brand-500/10 px-3 py-2 text-sm text-brand-800 dark:text-brand-200">ต้องเก็บเดือนละประมาณ <b className="num">{money(perMonth)}</b> บาท</p>}
        <Button block loading={busy} onClick={makeGoal}>{goal ? `ตั้งเป้า "${goal.name}" เป็น ${money(need)} บาท` : `สร้างเป้าหมายเงินฉุกเฉิน ${money(need)} บาท`}</Button>
        {goal && <Link to={`/goals/${goal.id}`} className="block text-center text-sm font-medium text-brand-600 dark:text-brand-300">ไปฝากเงินในเป้าหมายนี้</Link>}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- แบ่งเงินเดือน
const BUCKETS: { k: keyof Omit<SalaryPlan, 'income'>; label: string; desc: string }[] = [
  { k: 'needs', label: 'จำเป็น', desc: 'ค่าเช่า อาหาร เดินทาง บิล' },
  { k: 'wants', label: 'ใช้ตามใจ', desc: 'ช้อปปิ้ง เที่ยว บันเทิง' },
  { k: 'savings', label: 'เงินออม', desc: 'ฝากเข้าเป้าหมายเงินออม' },
  { k: 'debt', label: 'โปะหนี้', desc: 'ยอดผ่อนและโปะเพิ่ม' },
];
export function SalaryPlanner() {
  const { data, walletReady, saveProfile } = useData();
  const { toast } = useUi();
  const cur = monthKey(new Date());
  const lastM = shiftMonth(cur, -1);
  const avgInc = useMemo(() => { const ms = [1, 2, 3].map((k) => shiftMonth(cur, -k)); const v = ms.map((m) => totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === m)).income).filter((x) => x > 0); return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : 0; }, [data.transactions, cur]);
  const saved = data.profile?.salary_plan;
  const [inc, setInc] = useState(saved?.income ? String(saved.income) : avgInc ? String(avgInc) : '');
  const [p, setP] = useState<Omit<SalaryPlan, 'income'>>({ needs: saved?.needs ?? 50, wants: saved?.wants ?? 20, savings: saved?.savings ?? 20, debt: saved?.debt ?? 10 });
  const total = p.needs + p.wants + p.savings + p.debt;
  const income = parseAmount(inc) || 0;
  // ของจริงเดือนที่แล้ว: รายจ่ายรวม (จำเป็น+ตามใจ), เงินออมสุทธิ, จ่ายหนี้
  const actual = useMemo(() => ({
    spend: totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === lastM)).expense,
    savings: data.savingsTx.filter((t) => txMonthKey(t.occurred_at) === lastM).reduce((a, t) => a + (t.type === 'deposit' ? 1 : -1) * Number(t.amount), 0),
    debt: data.debtPayments.filter((t) => txMonthKey(t.paid_at) === lastM).reduce((a, t) => a + Number(t.amount), 0),
  }), [data, lastM]);
  const preset = (n: number, w: number, s: number, d: number) => setP({ needs: n, wants: w, savings: s, debt: d });
  return (
    <div className="space-y-4">
      <PageHeader title="แบ่งเงินเดือน" back />
      <Card className="space-y-3">
        <Field label="เงินเดือนต่อเดือน (บาท)" hint={avgInc ? `รายรับเฉลี่ย 3 เดือนล่าสุด ${money(avgInc)} บาท` : undefined}><Input inputMode="decimal" value={inc} onChange={(e) => setInc(e.target.value)} className="text-xl font-bold" /></Field>
        <div className="flex flex-wrap gap-2 text-sm">
          <button className="press rounded-full px-3 py-1.5 ring-1 ring-black/10 dark:ring-white/10" onClick={() => preset(50, 30, 20, 0)}>50/30/20</button>
          <button className="press rounded-full px-3 py-1.5 ring-1 ring-black/10 dark:ring-white/10" onClick={() => preset(50, 20, 20, 10)}>มีหนี้: 50/20/20/10</button>
          <button className="press rounded-full px-3 py-1.5 ring-1 ring-black/10 dark:ring-white/10" onClick={() => preset(60, 10, 10, 20)}>เร่งปลดหนี้: 60/10/10/20</button>
        </div>
      </Card>
      <Card className="space-y-4">
        {BUCKETS.map(({ k, label, desc }) => (
          <div key={k}>
            <div className="flex items-baseline justify-between"><span className="font-semibold">{label} <span className="text-xs font-normal text-neutral-500">{desc}</span></span><span className="num font-semibold">{money(round2((income * p[k]) / 100))}</span></div>
            <div className="mt-1 flex items-center gap-3"><input type="range" min={0} max={100} step={5} value={p[k]} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} className="flex-1 accent-emerald-500" aria-label={label} /><span className="w-10 text-right text-sm">{p[k]}%</span></div>
          </div>
        ))}
        <p className={`text-sm ${total === 100 ? 'text-brand-600 dark:text-brand-300' : 'text-rose-500'}`}>รวม {total}% {total !== 100 && '(ควรรวมเป็น 100%)'}</p>
        {walletReady && <Button block disabled={total !== 100 || !(income > 0)} onClick={async () => { try { await saveProfile({ salary_plan: { income, ...p } }); toast('บันทึกแผนแล้ว'); } catch { toast('บันทึกไม่สำเร็จ', 'err'); } }}>บันทึกแผน</Button>}
      </Card>
      {income > 0 && (actual.spend || actual.savings || actual.debt) ? (
        <Card>
          <h2 className="mb-2 font-semibold">เทียบกับเดือนที่แล้ว</h2>
          <ul className="space-y-2 text-sm">
            {[['ใช้จ่าย (จำเป็น + ตามใจ)', (income * (p.needs + p.wants)) / 100, actual.spend, 'less'], ['เงินออม', (income * p.savings) / 100, actual.savings, 'more'], ['จ่ายหนี้', (income * p.debt) / 100, actual.debt, 'more']].map(([l, plan, act, good]) => {
              const ok = good === 'less' ? Number(act) <= Number(plan) : Number(act) >= Number(plan);
              return <li key={String(l)} className="flex items-center justify-between gap-2"><span>{String(l)}</span><span className={`num flex items-center gap-1 ${ok ? 'text-brand-600 dark:text-brand-300' : 'text-amber-600'}`}>{ok ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{money(Number(act))} / แผน {money(Number(plan))}</span></li>;
            })}
          </ul>
        </Card>
      ) : null}
      {!walletReady && <p className="px-1 text-xs text-neutral-500">คำนวณได้เลย แต่การบันทึกแผนต้องรัน migration_005.sql ก่อน</p>}
      <div className="flex items-center gap-3 px-1"><Mascot mood="encourage" size={56} /><p className="text-sm text-neutral-500">เคล็ดลับ: โอนก้อนเงินออมทันทีที่เงินเดือนเข้า ก่อนเริ่มใช้</p></div>
    </div>
  );
}
