import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Card, Empty, Fab, Input, Money, PageHeader, Select, Seg, Spinner, Stepper } from '../components/ui';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { totals, txDateKey, txMonthKey } from '../lib/calc';
import { fmtDate, fmtMonth, monthKey, parseAmount, shiftMonth } from '../lib/format';
import { parseSearch } from '../lib/smartSearch';
import type { Transaction, TxType } from '../lib/types';

type Tab = 'all' | TxType;

export function Transactions() {
  const { data, loading } = useData();
  const [params, setParams] = useSearchParams();
  const tab = (['income', 'expense'].includes(params.get('type') || '') ? params.get('type') : 'all') as Tab;
  const [month, setMonth] = useState(monthKey(new Date()));
  const [allTime, setAllTime] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<'new' | 'old' | 'high' | 'low'>('new');
  const [minA, setMinA] = useState(''), [maxA, setMaxA] = useState('');
  const [more, setMore] = useState(false);
  const [form, setForm] = useState<{ open: boolean; initial: Transaction | null }>({ open: false, initial: null });

  const cats = tab === 'income' ? data.incomeCategories : tab === 'expense' ? data.expenseCategories : [];
  const lo = parseAmount(minA) || 0, hi = parseAmount(maxA) || 0;
  const filtered = !!(cat || lo || hi);
  const sq = useMemo(() => parseSearch(q, data), [q, data]);
  const list = useMemo(() => {
    return data.transactions.filter((t) =>
      (tab === 'all' || t.type === tab) &&
      (allTime || sq.hasDate || txMonthKey(t.occurred_at) === month) &&
      (!cat || t.income_category_id === cat || t.expense_category_id === cat) &&
      sq.test(t) &&
      (!lo || Number(t.amount) >= lo) && (!hi || Number(t.amount) <= hi))
      .sort((a, b) => sort === 'high' ? Number(b.amount) - Number(a.amount) : sort === 'low' ? Number(a.amount) - Number(b.amount)
        : sort === 'old' ? a.occurred_at.localeCompare(b.occurred_at) : b.occurred_at.localeCompare(a.occurred_at));
  }, [data, tab, month, allTime, sq, cat, sort, lo, hi]);

  const sum = totals(list);
  const groups = useMemo(() => {
    const g = new Map<string, Transaction[]>();
    if (sort === 'high' || sort === 'low') return list.length ? [['amount', list] as [string, Transaction[]]] : [];
    for (const t of list) { const k = txDateKey(t.occurred_at); g.set(k, [...(g.get(k) ?? []), t]); }
    return [...g.entries()];
  }, [list, sort]);

  const setTab = (v: Tab) => { setCat(''); setParams(v === 'all' ? {} : { type: v }, { replace: true }); };

  return (
    <div>
      <PageHeader title="รายรับ-รายจ่าย" />
      <Seg value={tab} onChange={setTab} options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'income', label: 'รายรับ' }, { value: 'expense', label: 'รายจ่าย' }]} />
      <div className="relative mb-3">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา เช่น อาหาร >200, กาแฟ สัปดาห์นี้" className="pl-11" type="search" />
      </div>
      {sq.chips.length > 0 && <div className="-mt-1 mb-3 flex flex-wrap gap-1.5">{sq.chips.map((c) => <span key={c} className="rounded-full bg-brand-500/10 px-2.5 py-1 text-xs font-medium text-brand-700 dark:text-brand-300">{c}</span>)}</div>}
      <div className="mb-3 flex gap-2">
        {tab !== 'all' && (
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="flex-1">
            <option value="">ทุกหมวด</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        )}
        <Select value={allTime ? 'all' : 'month'} onChange={(e) => setAllTime(e.target.value === 'all')} className="flex-1">
          <option value="month">รายเดือน</option>
          <option value="all">ย้อนหลังทั้งหมด</option>
        </Select>
        <button onClick={() => setMore(!more)} className={`grid h-12 w-12 flex-none place-items-center rounded-2xl ${filtered || sort !== 'new' ? 'bg-brand-500 text-white' : 'bg-black/5 dark:bg-white/10'}`} aria-label="จัดเรียงและกรอง"><SlidersHorizontal size={18} /></button>
      </div>
      {more && (
        <Card className="mb-3 space-y-3 !p-3">
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="new">ใหม่ไปเก่า</option><option value="old">เก่าไปใหม่</option>
            <option value="high">จำนวนเงินมากไปน้อย</option><option value="low">จำนวนเงินน้อยไปมาก</option>
          </Select>
          <div className="flex items-center gap-2"><Input inputMode="decimal" placeholder="ต่ำสุด" value={minA} onChange={(e) => setMinA(e.target.value)} /><span className="text-neutral-400">ถึง</span><Input inputMode="decimal" placeholder="สูงสุด" value={maxA} onChange={(e) => setMaxA(e.target.value)} /></div>
          {(filtered || sort !== 'new') && <button className="text-sm font-medium text-brand-600" onClick={() => { setSort('new'); setMinA(''); setMaxA(''); setCat(''); }}>ล้างตัวกรอง</button>}
        </Card>
      )}
      {!allTime && !sq.hasDate && <Stepper label={fmtMonth(month)} onPrev={() => setMonth(shiftMonth(month, -1))} onNext={() => setMonth(shiftMonth(month, 1))} />}

      <Card className="mb-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="text-xs text-neutral-500">รายรับ</p><p className="font-bold text-brand-600 dark:text-brand-300"><Money value={sum.income} /></p></div>
          <div><p className="text-xs text-neutral-500">รายจ่าย</p><p className="font-bold text-orange-600 dark:text-orange-300"><Money value={sum.expense} /></p></div>
          <div><p className="text-xs text-neutral-500">คงเหลือ</p><p className="font-bold"><Money value={sum.net} sign /></p></div>
        </div>
      </Card>

      {loading && !data.transactions.length ? <Spinner /> : groups.length === 0 ? (
        <Empty title={q || filtered ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการ'} text={q || filtered ? 'ลองเปลี่ยนคำค้นหรือหมวด' : 'แตะปุ่ม + เพื่อเพิ่มรายการแรก'} />
      ) : groups.map(([d, items]) => (
        <section key={d} className="mb-3">
          <div className="mb-1 flex justify-between px-1 text-sm text-neutral-500">
            <span>{d === 'amount' ? `${items.length} รายการ เรียงตามจำนวนเงิน` : fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <Money value={totals(items).net} sign />
          </div>
          <Card className="py-1">{items.map((t) => <TxRow key={t.id} t={t} onClick={() => setForm({ open: true, initial: t })} />)}</Card>
        </section>
      ))}

      <Fab label={tab === 'income' ? 'เพิ่มรายรับ' : tab === 'expense' ? 'เพิ่มรายจ่าย' : 'เพิ่มรายการ'} onClick={() => setForm({ open: true, initial: null })} />
      <TxForm open={form.open} onClose={() => setForm({ open: false, initial: null })} initial={form.initial} presetType={tab === 'income' ? 'income' : 'expense'} />
    </div>
  );
}
