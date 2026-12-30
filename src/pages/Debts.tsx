import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FileUp, Pencil, Wallet } from 'lucide-react';
import { useData } from '../context/DataContext';
import { CURSOR, Button, Card, Empty, Fab, Money, PageHeader, Progress } from '../components/ui';
import { DebtForm, PaymentForm } from '../components/forms/DebtForms';
import { debtStats } from '../lib/calc';
import { fmtDate, fmtDateTime, money, round2 } from '../lib/format';
import type { Debt, DebtPayment } from '../lib/types';

export function Debts() {
  const { data } = useData();
  const nav = useNavigate();
  const [form, setForm] = useState(false);
  const rows = useMemo(() => data.debts.map((d) => ({ d, s: debtStats(d, data.debtPayments) })), [data.debts, data.debtPayments]);
  const total = rows.reduce((a, r) => a + Number(r.d.principal), 0);
  const left = round2(rows.reduce((a, r) => a + r.s.remaining, 0));
  const paidPrincipal = round2(total - left);
  const paidAll = round2(rows.reduce((a, r) => a + r.s.totalPaid, 0));
  const monthly = rows.reduce((a, r) => a + (r.s.remaining > 0 ? Number(r.d.monthly_payment) : 0), 0);
  const pct = total > 0 ? (paidPrincipal / total) * 100 : 0;
  const active = rows.filter((r) => r.s.remaining > 0), closed = rows.filter((r) => r.s.remaining <= 0);

  return (
    <div>
      <PageHeader title="หนี้สิน" right={<button onClick={() => nav('/debts/import')} className="flex h-11 items-center gap-1.5 rounded-full bg-black/5 px-4 text-sm font-semibold dark:bg-white/10"><FileUp size={18} />นำเข้าไฟล์</button>} />
      <section className="mb-4 rounded-[28px] bg-[#3a1a21] p-5 text-white">
        <div className="flex items-center gap-5">
          <Ring pct={pct} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-rose-100/80">หนี้คงเหลือทั้งหมด (บาท)</p>
            <p className="text-3xl font-bold"><Money value={left} /></p>
            <p className="mt-2 text-sm text-rose-100/80">ปลดหนี้ไปแล้ว</p>
            <p className="text-lg font-semibold text-brand-300"><Money value={paidPrincipal} /></p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-rose-100/80">ยอดชำระทั้งหมด (รวมดอกเบี้ย)</p><p className="font-semibold"><Money value={paidAll} /></p></div>
          <div className="rounded-2xl bg-white/10 p-3"><p className="text-rose-100/80">ผ่อนรวมต่อเดือน</p><p className="font-semibold"><Money value={monthly} /></p></div>
        </div>
      </section>

      {rows.length === 0 ? (
        <Empty icon={<Wallet size={40} />} title="ยังไม่มีหนี้ที่บันทึกไว้" text="เพิ่มเจ้าหนี้เพื่อติดตามยอดคงเหลือและวันครบกำหนด" action={<div className="flex flex-col gap-2"><Button onClick={() => setForm(true)}>เพิ่มเจ้าหนี้</Button><Button variant="ghost" onClick={() => nav('/debts/import')}><FileUp size={18} />นำเข้าจากไฟล์ Excel / CSV</Button></div>} />
      ) : (
        <div className="space-y-3">
          {active.map(({ d, s }) => <DebtCard key={d.id} d={d} s={s} onClick={() => nav(`/debts/${d.id}`)} />)}
          {closed.length > 0 && <h2 className="px-1 pt-2 text-sm font-semibold text-neutral-500">ปิดหนี้แล้ว</h2>}
          {closed.map(({ d, s }) => <DebtCard key={d.id} d={d} s={s} onClick={() => nav(`/debts/${d.id}`)} />)}
        </div>
      )}
      <Fab label="เพิ่มเจ้าหนี้" onClick={() => setForm(true)} />
      <DebtForm open={form} onClose={() => setForm(false)} />
    </div>
  );
}

function Ring({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 42;
  return (
    <div className="relative h-28 w-28 flex-none">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="11" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#34d38a" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(Math.min(100, pct) / 100) * c} ${c}`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center leading-tight">
        <b className="text-2xl">{Math.round(pct)}%</b><span className="text-[11px] text-rose-100/80">ปลดหนี้แล้ว</span>
      </div>
    </div>
  );
}

function DebtCard({ d, s, onClick }: { d: Debt; s: ReturnType<typeof debtStats>; onClick: () => void }) {
  return (
    <Card onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{d.creditor_name}</p>
          <p className="text-xs text-neutral-500">{d.debt_type}{Number(d.interest_rate) ? ` · ดอกเบี้ย ${d.interest_rate}% ต่อปี` : ''}</p>
        </div>
        <span className="whitespace-nowrap text-sm font-semibold text-brand-600 dark:text-brand-300">{s.remaining <= 0 ? 'ปิดหนี้แล้ว ✓' : `${Math.round(s.paidPct)}%`}</span>
      </div>
      <div className="my-3"><Progress value={s.paidPct} /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-xs text-neutral-500">ปลดหนี้แล้ว</p><p className="text-lg font-bold text-brand-600 dark:text-brand-300"><Money value={s.principalPaid} /></p></div>
        <div><p className="text-xs text-neutral-500">คงเหลือ</p><p className="text-lg font-bold"><Money value={s.remaining} /></p></div>
      </div>
      {s.remaining > 0 && (
        <p className="mt-2 border-t border-black/5 pt-2 text-xs text-neutral-500 dark:border-white/5">
          {[Number(d.monthly_payment) ? `ผ่อนเดือนละ ${money(d.monthly_payment)}` : 'ยังไม่ได้ตั้งยอดผ่อน', s.nextDue ? `ครบกำหนด ${fmtDate(s.nextDue, { day: 'numeric', month: 'short' })}` : '', s.monthsLeft ? `อีกราว ${s.monthsLeft} งวด` : ''].filter(Boolean).join(' · ')}
        </p>
      )}
    </Card>
  );
}

export function DebtDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data } = useData();
  const debt = data.debts.find((d) => d.id === id);
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState<{ open: boolean; initial: DebtPayment | null }>({ open: false, initial: null });
  const hide = data.profile?.hide_amounts;

  const chart = useMemo(() => {
    if (!debt) return [];
    const asc = data.debtPayments.filter((p) => p.debt_id === debt.id).sort((a, b) => a.paid_at.localeCompare(b.paid_at));
    let bal = Number(debt.opening_balance);
    const pts = [{ name: fmtDate(debt.start_date, { day: 'numeric', month: 'short', year: '2-digit' }), คงเหลือ: bal }];
    for (const p of asc) { bal = Math.max(0, round2(bal - (p.amount - p.interest_amount))); pts.push({ name: fmtDate(p.paid_at, { day: 'numeric', month: 'short', year: '2-digit' }), คงเหลือ: bal }); }
    return pts;
  }, [debt, data.debtPayments]);

  if (!debt) return <div><PageHeader title="หนี้สิน" back /><Empty title="ไม่พบหนี้รายการนี้" /></div>;
  const s = debtStats(debt, data.debtPayments);

  return (
    <div>
      <PageHeader title={debt.creditor_name} back right={<button onClick={() => setEdit(true)} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="แก้ไขหนี้"><Pencil size={18} /></button>} />
      <Card className="mb-3">
        <div className="grid grid-cols-2 gap-3">
          <div><p className="text-xs text-neutral-500">ปลดหนี้แล้ว</p><p className="text-2xl font-bold text-brand-600 dark:text-brand-300"><Money value={s.principalPaid} /></p></div>
          <div><p className="text-xs text-neutral-500">คงเหลือ</p><p className="text-2xl font-bold"><Money value={s.remaining} /></p></div>
        </div>
        <div className="my-3"><Progress value={s.paidPct} /></div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <Info k="ประเภทหนี้" v={debt.debt_type} />
          <Info k="ยอดหนี้เริ่มต้น" v={<Money value={debt.principal} />} />
          <Info k="ดอกเบี้ย" v={`${Number(debt.interest_rate)}% ต่อปี`} />
          <Info k="ยอดผ่อนต่อเดือน" v={<Money value={debt.monthly_payment} />} />
          <Info k="ครบกำหนดทุกวันที่" v={debt.due_day ?? '-'} />
          <Info k="ครบกำหนดครั้งถัดไป" v={s.nextDue ? fmtDate(s.nextDue) : '-'} />
          <Info k="จ่ายแล้วทั้งหมด" v={<Money value={s.totalPaid} />} />
          <Info k="เป็นดอกเบี้ย" v={<Money value={s.interestPaid} />} />
          <Info k="ดอกเบี้ยต่อเดือนโดยประมาณ" v={<Money value={s.monthlyInterest} />} />
          <Info k="เหลืออีกประมาณ" v={s.remaining <= 0 ? 'ปิดหนี้แล้ว' : s.monthsLeft ? `${s.monthsLeft} งวด` : 'ยอดผ่อนไม่พอดอกเบี้ย'} />
        </dl>
        {debt.note && <p className="mt-3 text-sm text-neutral-500">{debt.note}</p>}
        {s.remaining > 0 && <Button block className="mt-4" onClick={() => setPay({ open: true, initial: null })}>บันทึกการชำระหนี้</Button>}
      </Card>

      {chart.length > 1 && (
        <Card className="mb-3">
          <h2 className="mb-2 font-semibold">ความคืบหน้าการปลดหนี้</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: -10, right: 6 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#34d38a" stopOpacity={0.5} /><stop offset="1" stopColor="#34d38a" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} tickFormatter={(v) => (hide ? '' : v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <Tooltip cursor={CURSOR} labelStyle={{ color: '#9ca3af' }} formatter={(v: number) => (hide ? '••••' : v.toLocaleString('th-TH'))} contentStyle={{ borderRadius: 12, border: 'none', background: '#161917', color: '#fff' }} />
                <Area type="monotone" dataKey="คงเหลือ" stroke="#34d38a" strokeWidth={2} fill="url(#g)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-semibold">ประวัติการชำระ</h2>
        {s.payments.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">ยังไม่มีการชำระ</p> : s.payments.map((p) => (
          <button key={p.id} onClick={() => setPay({ open: true, initial: p })} className="flex w-full items-center justify-between gap-3 border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
            <span>
              <span className="block font-medium"><Money value={p.amount} /> บาท</span>
              <span className="block text-xs text-neutral-500">{fmtDateTime(p.paid_at)}{Number(p.interest_amount) ? ` · ดอกเบี้ย ${hide ? '••••' : money(p.interest_amount)}` : ''}{p.note ? ` · ${p.note}` : ''}</span>
            </span>
            <span className="text-xs text-brand-600 dark:text-brand-300">เงินต้น <Money value={p.amount - p.interest_amount} /></span>
          </button>
        ))}
      </Card>

      <DebtForm open={edit} onClose={() => setEdit(false)} initial={debt} onDeleted={() => nav('/debts', { replace: true })} />
      <PaymentForm open={pay.open} onClose={() => setPay({ open: false, initial: null })} debt={debt} initial={pay.initial} />
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return <div><dt className="text-xs text-neutral-500">{k}</dt><dd className="font-medium">{v}</dd></div>;
}
