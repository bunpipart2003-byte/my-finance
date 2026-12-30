import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Receipt, Wallet } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, Money, PageHeader, Stepper } from '../components/ui';
import { TxRow } from '../components/TxRow';
import { TxForm, type TxPrefill } from '../components/forms/TxForm';
import { PaymentForm } from '../components/forms/DebtForms';
import { monthEvents, totals, txDateKey, txMonthKey, type CalEvent } from '../lib/calc';
import { clsx, daysInMonth, fmtDate, fmtMonth, fromDateKey, monthKey, pad, shiftMonth, todayKey } from '../lib/format';
import type { Debt, Transaction } from '../lib/types';

const short = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'ล.' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n)));

export function CalendarPage() {
  const { data } = useData();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [sel, setSel] = useState(todayKey());
  const [txForm, setTxForm] = useState<{ open: boolean; initial: Transaction | null; prefill: TxPrefill | null }>({ open: false, initial: null, prefill: null });
  const [payDebt, setPayDebt] = useState<Debt | null>(null);
  const hide = data.profile?.hide_amounts;

  const events = useMemo(() => monthEvents(month, data), [month, data]);
  const byDay = useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of data.transactions) if (txMonthKey(t.occurred_at) === month) { const k = txDateKey(t.occurred_at); m.set(k, [...(m.get(k) ?? []), t]); }
    return m;
  }, [data.transactions, month]);

  const first = (fromDateKey(month + '-01').getDay() + 6) % 7; // เริ่มวันจันทร์
  const n = daysInMonth(month);
  const selKey = sel.slice(0, 7) === month ? sel : month + '-01';
  const dayEvents = events.filter((e) => e.date === selKey);
  const dayTx = byDay.get(selKey) ?? [];

  function act(e: CalEvent) {
    if (e.kind === 'debt_due') setPayDebt(data.debts.find((d) => d.id === e.refId) ?? null);
    else if (e.kind === 'bill_due') {
      const b = data.bills.find((x) => x.id === e.refId);
      setTxForm({ open: true, initial: null, prefill: { amount: b ? Number(b.amount) || undefined : undefined, categoryId: b?.expense_category_id, note: b?.name } });
    } else setTxForm({ open: true, initial: null, prefill: { categoryId: data.incomeCategories[0]?.id, note: 'เงินเดือน' } });
  }

  return (
    <div>
      <PageHeader title="ปฏิทินการเงิน" back />
      <Stepper label={fmtMonth(month)} onPrev={() => setMonth(shiftMonth(month, -1))} onNext={() => setMonth(shiftMonth(month, 1))} />
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-4">
      <Card className="p-3 lg:p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-neutral-500">{['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((d) => <div key={d} className="py-1">{d}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: first }, (_, i) => <div key={'p' + i} />)}
          {Array.from({ length: n }, (_, i) => {
            const k = `${month}-${pad(i + 1)}`, l = byDay.get(k) ?? [], t = totals(l), ev = events.filter((e) => e.date === k);
            return (
              <button key={k} onClick={() => setSel(k)} aria-pressed={k === selKey}
                className={clsx('flex min-h-[64px] flex-col items-center gap-0.5 rounded-xl p-1 text-[10px] leading-tight lg:min-h-[104px] lg:items-start lg:gap-1 lg:p-2 lg:text-left lg:text-xs', k === selKey ? 'bg-brand-600 text-white' : 'bg-black/5 dark:bg-white/5', k === todayKey() && k !== selKey && 'ring-2 ring-brand-500')}>
                <b className="text-sm">{i + 1}</b>
                {!hide && t.income > 0 && <span className={k === selKey ? '' : 'text-brand-600 dark:text-brand-300'}>+{short(t.income)}</span>}
                {!hide && t.expense > 0 && <span className={k === selKey ? '' : 'text-orange-600 dark:text-orange-300'}>−{short(t.expense)}</span>}
                {ev.length > 0 && <span className="mt-auto hidden w-full space-y-0.5 lg:block">{ev.slice(0, 2).map((e, j) => <span key={j} className={clsx('block truncate rounded px-1 text-[10.5px]', k === selKey ? 'bg-white/20' : e.kind === 'salary' ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300' : e.kind === 'debt_due' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{e.title.replace(/^ชำระหนี้ |^จ่ายบิล /, '')}</span>)}{ev.length > 2 && <span className="block px-1 text-[10px] opacity-70">+{ev.length - 2}</span>}</span>}
                {ev.length > 0 && <span className="mt-auto flex gap-0.5 lg:hidden">{ev.slice(0, 3).map((e, j) => <i key={j} className={clsx('h-1.5 w-1.5 rounded-full', e.kind === 'salary' ? 'bg-sky-400' : e.kind === 'debt_due' ? 'bg-rose-400' : 'bg-amber-400')} />)}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-neutral-500">
          <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" />เงินเดือนเข้า</span>
          <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-400" />ครบกำหนดชำระหนี้</span>
          <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400" />วันจ่ายบิล</span>
        </div>
      </Card>

      <div className="lg:sticky lg:top-4">
      <h2 className="mb-2 mt-4 px-1 font-semibold lg:mt-0">{fmtDate(selKey, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
      {dayEvents.length > 0 && (
        <Card className="mb-3 py-2">
          {dayEvents.map((e) => (
            <div key={e.kind + e.refId} className="flex items-center gap-3 border-b border-black/5 py-2 last:border-0 dark:border-white/5">
              <span className={clsx('grid h-10 w-10 flex-none place-items-center rounded-2xl', e.kind === 'salary' ? 'bg-sky-500/15 text-sky-500' : e.kind === 'debt_due' ? 'bg-rose-500/15 text-rose-400' : 'bg-amber-500/15 text-amber-500')}>
                {e.kind === 'salary' ? <Banknote size={18} /> : e.kind === 'debt_due' ? <Wallet size={18} /> : <Receipt size={18} />}
              </span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{e.title}</span>{e.amount ? <span className="text-xs text-neutral-500"><Money value={e.amount} /> บาท</span> : null}</span>
              <Button variant="soft" className="h-10 px-3 text-sm" onClick={() => act(e)}>{e.kind === 'salary' ? 'บันทึกรายรับ' : 'บันทึกจ่าย'}</Button>
            </div>
          ))}
        </Card>
      )}
      <Card className="py-1">
        {dayTx.length ? dayTx.map((t) => <TxRow key={t.id} t={t} onClick={() => setTxForm({ open: true, initial: t, prefill: null })} />) : <p className="py-6 text-center text-sm text-neutral-500">ไม่มีรายการวันนี้</p>}
      </Card>
      </div>
      </div>
      {!data.profile?.salary_day && <p className="mt-3 text-center text-sm text-neutral-500">ตั้งวันเงินเดือนเข้าได้ที่ <Link to="/settings" className="text-brand-600 dark:text-brand-300">ตั้งค่า</Link> · เพิ่มบิลประจำได้ที่ <Link to="/bills" className="text-brand-600 dark:text-brand-300">บิลประจำ</Link></p>}

      <TxForm open={txForm.open} onClose={() => setTxForm({ open: false, initial: null, prefill: null })} initial={txForm.initial} prefill={txForm.prefill}
        presetType={txForm.prefill?.note === 'เงินเดือน' ? 'income' : 'expense'} />
      {payDebt && <PaymentForm open={!!payDebt} onClose={() => setPayDebt(null)} debt={payDebt} />}
    </div>
  );
}
