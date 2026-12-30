import { useEffect, useMemo, useState } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, FileText, FileUp, Pencil, Plus, Route, ScanLine, Trash2, Wallet } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Button, Card, ConfirmButton, Empty, ErrorText, Field, Input, Money, PageHeader, Progress, Ring, Sheet } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { DebtForm, PaymentForm } from '../components/forms/DebtForms';
import { debtStats } from '../lib/calc';
import { fmtDate, fmtDateTime, money, parseAmount, round2 } from '../lib/format';
import { thaiError } from '../lib/supabase';
import { debtDocUrl, deleteDebtDoc } from '../services/debtDocs';
import type { Debt, DebtDocument, DebtInstallment, DebtPayment } from '../lib/types';

export function Debts() {
  const { data } = useData();
  const nav = useNavigate();
  const [form, setForm] = useState(false);
  const [params, setParams] = useSearchParams();
  useEffect(() => { if (params.get('new') === '1') { setForm(true); setParams({}, { replace: true }); } }, [params, setParams]);
  const rows = useMemo(() => data.debts.map((d) => ({ d, s: debtStats(d, data.debtPayments) })), [data.debts, data.debtPayments]);
  const total = rows.reduce((a, r) => a + Number(r.d.principal), 0);
  const left = round2(rows.reduce((a, r) => a + r.s.remaining, 0));
  const paidPrincipal = round2(total - left);
  const monthly = rows.reduce((a, r) => a + (r.s.remaining > 0 ? Number(r.d.monthly_payment) : 0), 0);
  const pct = total > 0 ? (paidPrincipal / total) * 100 : 0;
  const active = rows.filter((r) => r.s.remaining > 0), closed = rows.filter((r) => r.s.remaining <= 0);
  const months = active.map((r) => r.s.monthsLeft);
  const freeDate = active.length && months.every((x) => x !== null) ? (() => { const d = new Date(); d.setMonth(d.getMonth() + Math.max(...(months as number[]))); return d; })() : null;
  const btn = 'press flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-white px-2 text-[13px] font-semibold ring-1 ring-black/5 dark:bg-white/[.05] dark:ring-white/10';

  return (
    <div>
      <PageHeader title="หนี้สิน" add={rows.length ? { label: 'เพิ่มเจ้าหนี้', onClick: () => setForm(true) } : undefined} />
      <Card glow="pink" media="card_debt_summary" className="mb-4">
        <div className="mb-3 flex items-center justify-between"><p className="font-semibold">ภารกิจปลดหนี้</p><Mascot mood={!rows.length || active.length ? 'encourage' : 'cheer'} size={44} still spot="debts" /></div>
        <div className="flex items-center gap-4">
          <Ring pct={pct} size={104} color="pink"><b className="num text-xl">{Math.round(pct)}%</b><span className="text-[11px] text-neutral-500">ปลดแล้ว</span></Ring>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-neutral-500">หนี้คงเหลือ (บาท)</p>
            <p className="num truncate text-[28px] font-extrabold leading-tight text-rose-600 dark:text-rose-300"><Money value={left} animate /></p>
            <p className="mt-1 text-sm text-neutral-500">ปลดไปแล้ว <Money value={paidPrincipal} animate className="font-semibold text-brand-600 dark:text-brand-300" /></p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-2xl bg-black/5 p-3 dark:bg-white/[.04]"><p className="text-xs text-neutral-500">ผ่อนรวมต่อเดือน</p><p className="num font-semibold"><Money value={monthly} /></p></div>
          <div className="rounded-2xl bg-black/5 p-3 dark:bg-white/[.04]"><p className="text-xs text-neutral-500">คาดว่าปลดหนี้หมด</p><p className="font-semibold">{!rows.length ? '-' : !active.length ? 'ปลดหนี้หมดแล้ว' : freeDate ? fmtDate(freeDate, { month: 'short', year: 'numeric' }) : 'ตั้งยอดผ่อนให้ครบก่อน'}</p></div>
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <button onClick={() => nav('/debts/plan')} className={btn}><Route size={18} className="text-brand-600 dark:text-brand-300" />แผนปลดหนี้</button>
        <button onClick={() => nav('/debts/scan')} className={btn}><ScanLine size={18} className="text-sky-600 dark:text-sky-300" />สแกน</button>
        <button onClick={() => nav('/debts/import')} className={btn}><FileUp size={18} className="text-violet-600 dark:text-violet-300" />นำเข้าไฟล์</button>
      </div>

      {rows.length === 0 ? (
        <Empty icon={<Wallet size={40} />} title="ยังไม่มีหนี้ที่บันทึกไว้" text="เพิ่มเอง หรือใช้ปุ่มสแกนและนำเข้าไฟล์ด้านบน" action={<Button onClick={() => setForm(true)}>+ เพิ่มเจ้าหนี้</Button>} />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {active.map(({ d, s }) => <DebtCard key={d.id} d={d} s={s} onClick={() => nav(`/debts/${d.id}`)} />)}
          {closed.length > 0 && <h2 className="px-1 pt-2 text-sm font-semibold text-neutral-500 lg:col-span-2">ปิดหนี้แล้ว</h2>}
          {closed.map(({ d, s }) => <DebtCard key={d.id} d={d} s={s} onClick={() => nav(`/debts/${d.id}`)} />)}
        </div>
      )}
      <DebtForm open={form} onClose={() => setForm(false)} />
    </div>
  );
}

function DebtCard({ d, s, onClick }: { d: Debt; s: ReturnType<typeof debtStats>; onClick: () => void }) {
  const done = s.remaining <= 0;
  return (
    <Card glow={done ? 'green' : 'pink'} media={[`debt:${d.id}`, 'card_debt_item']} onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="truncate font-semibold">{d.creditor_name}</p><p className="text-xs text-neutral-500">{d.debt_type}{Number(d.interest_rate) ? ` · ${d.interest_rate}% ต่อปี` : ''}</p></div>
        <span className={`num flex-none whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-bold ${done ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300' : 'bg-rose-500/10 text-rose-600 dark:text-rose-300'}`}>{done ? 'ปิดแล้ว' : `${Math.round(s.paidPct)}%`}</span>
      </div>
      <div className="my-3"><Progress value={s.paidPct} /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-xs text-neutral-500">ปลดหนี้แล้ว</p><p className="num text-lg font-bold text-brand-700 dark:text-brand-300"><Money value={s.principalPaid} /></p></div>
        <div className="text-right"><p className="text-xs text-neutral-500">คงเหลือ</p><p className="num text-lg font-bold"><Money value={s.remaining} /></p></div>
      </div>
      {!done && <p className="mt-2 border-t border-black/5 pt-2 text-xs text-neutral-500 dark:border-white/5">{[Number(d.monthly_payment) ? `ผ่อนเดือนละ ${money(d.monthly_payment)}` : 'ยังไม่ได้ตั้งยอดผ่อน', s.nextDue ? `ครบกำหนด ${fmtDate(s.nextDue, { day: 'numeric', month: 'short' })}` : '', s.monthsLeft ? `อีกราว ${s.monthsLeft} งวด` : ''].filter(Boolean).join(' · ')}</p>}
    </Card>
  );
}

export function DebtDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data } = useData();
  const debt = data.debts.find((d) => d.id === id);
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState<{ open: boolean; initial: DebtPayment | null; inst: DebtInstallment | null }>({ open: false, initial: null, inst: null });
  const [instForm, setInstForm] = useState<{ open: boolean; initial: DebtInstallment | null }>({ open: false, initial: null });
  const hide = !!data.profile?.hide_amounts;

  const insts = useMemo(() => data.installments.filter((x) => x.debt_id === id).sort((a, b) => a.no - b.no), [data.installments, id]);
  const docs = useMemo(() => data.debtDocuments.filter((x) => x.debt_id === id), [data.debtDocuments, id]);
  const paidByInst = useMemo(() => new Map(data.debtPayments.filter((p) => p.debt_id === id && p.installment_id).map((p) => [p.installment_id!, p])), [data.debtPayments, id]);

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
  const termTotal = insts.length || debt.term_months || null;
  const paidCount = insts.length ? insts.filter((x) => paidByInst.has(x.id)).length : null;
  const nextInst = insts.find((x) => !paidByInst.has(x.id));

  return (
    <div className="space-y-3">
      <PageHeader title={debt.creditor_name} back right={<button onClick={() => setEdit(true)} className="press grid h-11 w-11 place-items-center rounded-2xl bg-black/5 dark:bg-white/[.06]" aria-label="แก้ไขหนี้"><Pencil size={18} /></button>} />
      <Card glow={s.remaining <= 0 ? 'green' : 'pink'}>
        <div className="flex items-center gap-4">
          <Ring pct={s.paidPct} size={110} color={s.remaining <= 0 ? 'green' : 'pink'}><b className="font-game text-xl">{Math.round(s.paidPct)}%</b></Ring>
          <div className="grid flex-1 gap-2">
            <div><p className="text-xs text-neutral-500">ยอดหนี้คงเหลือ</p><p className="font-game text-2xl font-extrabold"><Money value={s.remaining} animate /></p></div>
            <div><p className="text-xs text-neutral-500">ปลดหนี้แล้ว</p><p className="font-game text-lg font-bold text-brand-600 dark:text-brand-300"><Money value={s.principalPaid} animate /></p></div>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <Info k="ยอดหนี้เริ่มต้น" v={<Money value={debt.principal} />} />
          <Info k="อัตราดอกเบี้ย" v={`${Number(debt.interest_rate)}% ต่อปี`} />
          <Info k="จำนวนงวดทั้งหมด" v={termTotal ?? '-'} />
          <Info k="งวดที่ชำระแล้ว" v={paidCount ?? (s.payments.length ? `${s.payments.length} ครั้ง` : '0')} />
          <Info k="งวดที่เหลือ" v={termTotal && paidCount !== null ? termTotal - paidCount : s.monthsLeft !== null ? `ประมาณ ${s.monthsLeft}` : '-'} />
          <Info k="ยอดผ่อนต่อเดือน" v={<Money value={debt.monthly_payment} />} />
          <Info k="ครบกำหนดครั้งถัดไป" v={nextInst?.due_date ? fmtDate(nextInst.due_date) : s.nextDue ? fmtDate(s.nextDue) : '-'} />
          <Info k="ดอกเบี้ยที่จ่ายแล้ว" v={<Money value={s.interestPaid} />} />
        </dl>
        {!insts.length && s.remaining > 0 && <p className="mt-2 text-xs text-neutral-500">งวดที่เหลือเป็นค่าประมาณจากยอดผ่อนและดอกเบี้ย ใส่ตารางผ่อนตามเอกสารด้านล่างเพื่อให้ตรงตามจริง</p>}
        {s.remaining > 0 && <Button block className="mt-4" onClick={() => setPay({ open: true, initial: null, inst: nextInst ?? null })}>{nextInst ? `ชำระงวดที่ ${nextInst.no}` : 'บันทึกการชำระหนี้'}</Button>}
      </Card>

      {docs.length > 0 && <DocsCard docs={docs} />}

      <Card glow="cyan">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">ตารางผ่อนชำระ</h2><Button variant="soft" className="h-9 px-3 text-sm" onClick={() => setInstForm({ open: true, initial: null })}><Plus size={16} />เพิ่มงวด</Button></div>
        {insts.length === 0 ? <p className="py-4 text-center text-sm text-neutral-500">ยังไม่มีตารางผ่อน สแกนเอกสารหรือเพิ่มงวดเองได้</p> : (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs text-neutral-500"><th className="py-2 pr-2">งวด</th><th className="pr-2">ครบกำหนด</th><th className="pr-2 text-right">เงินต้น</th><th className="pr-2 text-right">ดอกเบี้ย</th><th className="pr-2 text-right">รวม</th><th className="pr-2 text-right">คงเหลือ</th><th className="text-right">สถานะ</th></tr></thead>
              <tbody>
                {insts.map((x) => {
                  const p = paidByInst.get(x.id);
                  const v = (n: number | null) => (n === null ? '–' : hide ? '••••' : money(n));
                  return (
                    <tr key={x.id} className="border-t border-black/5 dark:border-white/5">
                      <td className="py-2 pr-2 font-game"><button onClick={() => setInstForm({ open: true, initial: x })} className="underline decoration-dotted">{x.no}</button></td>
                      <td className="pr-2 whitespace-nowrap">{x.due_date ? fmtDate(x.due_date, { day: 'numeric', month: 'short', year: '2-digit' }) : '–'}</td>
                      <td className="pr-2 text-right tabular-nums">{v(x.principal)}</td>
                      <td className="pr-2 text-right tabular-nums">{v(x.interest)}</td>
                      <td className="pr-2 text-right font-semibold tabular-nums">{v(x.total)}</td>
                      <td className="pr-2 text-right tabular-nums text-neutral-500">{v(x.balance_after)}</td>
                      <td className="text-right">{p ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-neon-green"><Check size={14} />จ่ายแล้ว</span>
                        : <button onClick={() => setPay({ open: true, initial: null, inst: x })} className="press rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white dark:bg-brand-500 dark:text-white">จ่าย</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {insts.length > 0 && <p className="mt-2 text-xs text-neutral-500">ตัวเลขในตารางมาจากเอกสารหรือที่คุณกรอกเอง แอปไม่คำนวณแทน ช่องที่เป็น – คือเอกสารไม่ได้ระบุ</p>}
      </Card>

      {chart.length > 1 && (
        <Card glow="green">
          <h2 className="mb-2 font-semibold">ความคืบหน้าการปลดหนี้</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ left: -10, right: 6 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--b-400))" stopOpacity={0.5} /><stop offset="1" stopColor="rgb(var(--b-400))" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.08} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'currentColor' }} axisLine={false} tickLine={false} tickFormatter={(v) => (hide ? '' : v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
                <Tooltip cursor={CURSOR} labelStyle={{ color: 'rgb(var(--muted))' }} formatter={(v: number) => (hide ? '••••' : v.toLocaleString('th-TH'))} contentStyle={{ borderRadius: 14, border: '1px solid rgb(var(--b-400) / .3)', background: 'rgb(var(--tip-bg))', color: 'rgb(var(--tip-fg))', fontSize: 13 }} />
                <Area isAnimationActive={chartAnim()} type="monotone" dataKey="คงเหลือ" stroke="rgb(var(--b-400))" strokeWidth={2} fill="url(#g)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-semibold">ประวัติการชำระเงินจริง</h2>
        {s.payments.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">ยังไม่มีการชำระ</p> : s.payments.map((p) => {
          const inst = insts.find((x) => x.id === p.installment_id);
          return (
            <button key={p.id} onClick={() => setPay({ open: true, initial: p, inst: null })} className="flex w-full items-center justify-between gap-3 border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
              <span>
                <span className="block font-medium"><Money value={p.amount} /> บาท{inst ? <span className="ml-1 text-xs text-neon-cyan">งวดที่ {inst.no}</span> : null}</span>
                <span className="block text-xs text-neutral-500">{fmtDateTime(p.paid_at)}{Number(p.interest_amount) ? ` · ดอกเบี้ย ${hide ? '••••' : money(p.interest_amount)}` : ''}{p.note ? ` · ${p.note}` : ''}</span>
              </span>
              <span className="text-xs text-brand-600 dark:text-brand-300">เงินต้น <Money value={p.amount - p.interest_amount} /></span>
            </button>
          );
        })}
      </Card>

      <DebtForm open={edit} onClose={() => setEdit(false)} initial={debt} onDeleted={() => nav('/debts', { replace: true })} />
      <PaymentForm open={pay.open} onClose={() => setPay({ open: false, initial: null, inst: null })} debt={debt} initial={pay.initial} installment={pay.inst} />
      <InstallmentForm open={instForm.open} onClose={() => setInstForm({ open: false, initial: null })} debt={debt} initial={instForm.initial} nextNo={(insts[insts.length - 1]?.no ?? 0) + 1} />
    </div>
  );
}

function DocsCard({ docs }: { docs: DebtDocument[] }) {
  const { remove } = useData();
  const { toast } = useUi();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [view, setView] = useState<DebtDocument | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all(docs.map(async (d) => [d.id, await debtDocUrl(d.path).catch(() => '')] as const)).then((r) => live && setUrls(Object.fromEntries(r)));
    return () => { live = false; };
  }, [docs]);
  return (
    <Card glow="purple">
      <h2 className="mb-2 font-semibold">เอกสารต้นฉบับ</h2>
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {docs.map((d) => (
          <button key={d.id} onClick={() => setView(d)} className="press h-28 w-24 flex-none overflow-hidden rounded-2xl bg-black/5 ring-1 ring-black/10 dark:bg-white/5 dark:ring-white/10">
            {d.mime?.includes('pdf') || !urls[d.id] ? <span className="flex h-full flex-col items-center justify-center gap-1 text-xs text-neutral-500"><FileText size={26} />{d.mime?.includes('pdf') ? 'PDF' : 'กำลังโหลด'}</span> : <img src={urls[d.id]} alt={`เอกสารหน้า ${d.page_no}`} className="h-full w-full object-cover" />}
          </button>
        ))}
      </div>
      <Sheet open={!!view} onClose={() => setView(null)} title={view?.file_name || 'เอกสาร'}>
        {view && (
          <div className="space-y-3">
            {view.mime?.includes('pdf') ? <a href={urls[view.id]} target="_blank" rel="noreferrer" className="block rounded-2xl bg-black/5 p-4 text-center font-semibold text-brand-600 dark:bg-white/5 dark:text-brand-300">เปิดไฟล์ PDF</a>
              : <img src={urls[view.id]} alt="เอกสาร" className="w-full rounded-2xl" />}
            <ConfirmButton className="w-full" onConfirm={async () => { try { await remove('debtDocuments', view.id); await deleteDebtDoc(view.path); setView(null); toast('ลบเอกสารแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }}><Trash2 size={16} />ลบเอกสารนี้</ConfirmButton>
          </div>
        )}
      </Sheet>
    </Card>
  );
}

function InstallmentForm({ open, onClose, debt, initial, nextNo }: { open: boolean; onClose: () => void; debt: Debt; initial: DebtInstallment | null; nextNo: number }) {
  const { create, update, remove } = useData();
  const { toast } = useUi();
  const [f, setF] = useState({ no: '', due: '', principal: '', interest: '', total: '', balance: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const s = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
    setF({ no: String(initial?.no ?? nextNo), due: initial?.due_date ?? '', principal: s(initial?.principal), interest: s(initial?.interest), total: s(initial?.total), balance: s(initial?.balance_after) });
    setErr(null);
  }, [open, initial, nextNo]);
  const num = (v: string) => (v.trim() === '' ? null : parseAmount(v));
  async function save() {
    const no = Number(f.no);
    if (!Number.isInteger(no) || no < 1) return setErr('เลขงวดต้องเป็นจำนวนเต็มตั้งแต่ 1');
    const vals = { principal: num(f.principal), interest: num(f.interest), total: num(f.total), balance_after: num(f.balance) };
    if (Object.values(vals).some((v) => v !== null && (isNaN(v) || v < 0))) return setErr('ตัวเลขไม่ถูกต้อง');
    setBusy(true);
    try {
      const row = { debt_id: debt.id, no, due_date: f.due || null, ...vals };
      if (initial) await update('installments', initial.id, row); else await create('installments', row);
      toast('บันทึกงวดแล้ว'); onClose();
    } catch (e) { setErr(thaiError(e)); } finally { setBusy(false); }
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Sheet open={open} onClose={onClose} title={initial ? `แก้ไขงวดที่ ${initial.no}` : 'เพิ่มงวด'}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="งวดที่"><Input inputMode="numeric" value={f.no} onChange={set('no')} /></Field>
          <Field label="วันครบกำหนด"><Input type="date" value={f.due} onChange={set('due')} /></Field>
          <Field label="เงินต้น"><Input inputMode="decimal" value={f.principal} onChange={set('principal')} placeholder="ตามเอกสาร" /></Field>
          <Field label="ดอกเบี้ย"><Input inputMode="decimal" value={f.interest} onChange={set('interest')} placeholder="ตามเอกสาร" /></Field>
          <Field label="ยอดรวมงวดนี้"><Input inputMode="decimal" value={f.total} onChange={set('total')} placeholder="ตามเอกสาร" /></Field>
          <Field label="คงเหลือหลังงวดนี้"><Input inputMode="decimal" value={f.balance} onChange={set('balance')} placeholder="ตามเอกสาร" /></Field>
        </div>
        <p className="text-xs text-neutral-500">ใส่ตามที่เอกสารระบุ ช่องไหนเอกสารไม่มีให้เว้นว่าง</p>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { try { await remove('installments', initial.id); toast('ลบงวดแล้ว'); onClose(); } catch (e) { setErr(thaiError(e)); } }}>ลบ</ConfirmButton>}
          <Button className="flex-[2]" loading={busy} onClick={save}>บันทึก</Button>
        </div>
      </div>
    </Sheet>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return <div><dt className="text-xs text-neutral-500">{k}</dt><dd className="font-medium">{v}</dd></div>;
}
