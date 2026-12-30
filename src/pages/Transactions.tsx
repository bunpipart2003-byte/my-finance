import { useSwipe } from '../lib/useSwipe';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useWide } from '../lib/useWide';
import { TxTable } from '../components/desktop/TxTable';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Card, Empty, Input, Money, PageHeader, Select, Seg, Spinner } from '../components/ui';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { totals, txDateKey, txMonthKey } from '../lib/calc';
import { fmtDate, fmtMonth, monthKey, parseAmount, shiftMonth, toDateKey } from '../lib/format';
import { parseSearch } from '../lib/smartSearch';
import type { Transaction, TxType } from '../lib/types';

type Tab = 'all' | TxType;

export function Transactions() {
  const { data, loading } = useData();
  const [params, setParams] = useSearchParams();
  const tab = (['income', 'expense'].includes(params.get('type') || '') ? params.get('type') : 'all') as Tab;
  const [month, setMonth] = useState(monthKey(new Date()));
  useSwipe(() => setMonth((m) => shiftMonth(m, -1)), () => setMonth((m) => shiftMonth(m, 1)));
  const [allTime, setAllTime] = useState(false);
  const [range, setRange] = useState(false);
  const [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState<'new' | 'old' | 'high' | 'low'>('new');
  const [minA, setMinA] = useState(''), [maxA, setMaxA] = useState('');
  const [more, setMore] = useState(false);
  const wide = useWide();
  const [form, setForm] = useState<{ open: boolean; initial: Transaction | null }>({ open: false, initial: null });

  useEffect(() => { setCat((c) => (!c || tab === 'all' || (tab === 'income' ? data.incomeCategories : data.expenseCategories).some((x) => x.id === c) ? c : '')); }, [tab, data.incomeCategories, data.expenseCategories]);
  const cats = tab === 'income' ? data.incomeCategories : tab === 'expense' ? data.expenseCategories : [];
  const lo = parseAmount(minA) || 0, hi = parseAmount(maxA) || 0;
  const useRange = range && !!(from || to);
  const filtered = !!(cat || lo || hi || useRange);
  const sq = useMemo(() => parseSearch(q, data), [q, data]);
  const list = useMemo(() => {
    return data.transactions.filter((t) =>
      (tab === 'all' || t.type === tab) &&
      (useRange ? (!from || toDateKey(new Date(t.occurred_at)) >= from) && (!to || toDateKey(new Date(t.occurred_at)) <= to) : (allTime || range || sq.hasDate || txMonthKey(t.occurred_at) === month)) &&
      (!cat || t.income_category_id === cat || t.expense_category_id === cat) &&
      sq.test(t) &&
      (!lo || Number(t.amount) >= lo) && (!hi || Number(t.amount) <= hi))
      .sort((a, b) => sort === 'high' ? Number(b.amount) - Number(a.amount) : sort === 'low' ? Number(a.amount) - Number(b.amount)
        : sort === 'old' ? a.occurred_at.localeCompare(b.occurred_at) : b.occurred_at.localeCompare(a.occurred_at));
  }, [data, tab, month, allTime, sq, cat, sort, lo, hi, useRange, range, from, to]);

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
      <PageHeader title="รายรับ-รายจ่าย" add={{ label: tab === 'income' ? 'รายรับ' : tab === 'expense' ? 'รายจ่าย' : 'เพิ่ม', onClick: () => setForm({ open: true, initial: null }) }} />
      <Seg value={tab} onChange={setTab} options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'income', label: 'รายรับ' }, { value: 'expense', label: 'รายจ่าย' }]} />
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
          <Input id="tx-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={wide ? "ค้นหา เช่น อาหาร >200 (กด / เพื่อค้นหา)" : "ค้นหา เช่น อาหาร >200"} className="pl-11" type="search" />
        </div>
        <button onClick={() => setMore(!more)} className={`press relative grid h-12 w-12 flex-none place-items-center rounded-2xl ${more || filtered || sort !== 'new' || allTime || range ? 'bg-brand-500 text-white' : 'bg-black/5 dark:bg-white/10'}`} aria-label="จัดเรียงและกรอง" aria-expanded={more}><SlidersHorizontal size={18} /></button>
      </div>
      {sq.chips.length > 0 && <div className="-mt-1 mb-3 flex flex-wrap gap-1.5">{sq.chips.map((c) => <span key={c} className="rounded-full bg-brand-500/10 px-2.5 py-1 text-xs font-medium text-brand-700 dark:text-brand-300">{c}</span>)}</div>}
      {more && (
        <Card className="mb-3 space-y-3 !p-3">
          <div className="grid grid-cols-2 gap-2">
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="หมวดหมู่">
              <option value="">ทุกหมวด</option>
              {tab === 'all' ? (<>
                <optgroup label="รายจ่าย">{data.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                <optgroup label="รายรับ">{data.incomeCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
              </>) : cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={range ? 'range' : allTime ? 'all' : 'month'} onChange={(e) => { setRange(e.target.value === 'range'); setAllTime(e.target.value === 'all'); }} aria-label="ช่วงเวลา">
              <option value="month">รายเดือน</option>
              <option value="range">เลือกช่วงวันที่</option>
              <option value="all">ย้อนหลังทั้งหมด</option>
            </Select>
          </div>
          {range && <div className="flex items-center gap-2"><Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="ตั้งแต่วันที่" /><span className="text-neutral-400">ถึง</span><Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="ถึงวันที่" /></div>}
          <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="new">ใหม่ไปเก่า</option><option value="old">เก่าไปใหม่</option>
            <option value="high">จำนวนเงินมากไปน้อย</option><option value="low">จำนวนเงินน้อยไปมาก</option>
          </Select>
          <div className="flex items-center gap-2"><Input inputMode="decimal" placeholder="ต่ำสุด" value={minA} onChange={(e) => setMinA(e.target.value)} /><span className="text-neutral-400">ถึง</span><Input inputMode="decimal" placeholder="สูงสุด" value={maxA} onChange={(e) => setMaxA(e.target.value)} /></div>
          {(filtered || sort !== 'new' || allTime || range) && <button className="text-sm font-medium text-brand-600" onClick={() => { setSort('new'); setMinA(''); setMaxA(''); setCat(''); setAllTime(false); setRange(false); setFrom(''); setTo(''); }}>ล้างตัวกรอง</button>}
        </Card>
      )}
      <Card media="card_tx_summary" className="mb-4 !p-3">
        {!allTime && !range && !sq.hasDate ? (
          <div className="-mx-1 -mt-1 mb-2 flex items-center justify-between">
            <button onClick={() => setMonth(shiftMonth(month, -1))} className="press grid h-9 w-9 place-items-center rounded-xl" aria-label="เดือนก่อน"><ChevronLeft size={19} /></button>
            <span className="text-sm font-semibold">{fmtMonth(month)}</span>
            <button onClick={() => setMonth(shiftMonth(month, 1))} className="press grid h-9 w-9 place-items-center rounded-xl" aria-label="เดือนถัดไป"><ChevronRight size={19} /></button>
          </div>
        ) : <p className="mb-2 text-center text-sm font-semibold">{sq.hasDate ? sq.chips.join(' · ') : range ? (useRange ? `${from ? fmtDate(from, { day: 'numeric', month: 'short', year: '2-digit' }) : 'แรกสุด'} ถึง ${to ? fmtDate(to, { day: 'numeric', month: 'short', year: '2-digit' }) : 'ล่าสุด'}` : 'เลือกวันที่ในตัวกรองด้านบน') : 'ย้อนหลังทั้งหมด'}</p>}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="text-xs text-neutral-500">รายรับ</p><p className="num truncate font-bold text-emerald-600 dark:text-emerald-300"><Money value={sum.income} /></p></div>
          <div><p className="text-xs text-neutral-500">รายจ่าย</p><p className="num truncate font-bold text-orange-600 dark:text-orange-300"><Money value={sum.expense} /></p></div>
          <div><p className="text-xs text-neutral-500">คงเหลือ</p><p className="num truncate font-bold"><Money value={sum.net} sign /></p></div>
        </div>
      </Card>

      {loading && !data.transactions.length ? <Spinner /> : groups.length === 0 ? (
        <Empty title={q || filtered ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการ'} text={q || filtered ? 'ลองเปลี่ยนคำค้นหรือหมวด' : 'แตะปุ่ม + มุมขวาบน เพื่อเพิ่มรายการแรก'} />
      ) : wide ? <TxTable list={list} onOpen={(t) => setForm({ open: true, initial: t })} /> : groups.map(([d, items]) => (
        <section key={d} className="mb-3">
          <div className="mb-1 flex justify-between px-1 text-sm text-neutral-500">
            <span>{d === 'amount' ? `${items.length} รายการ เรียงตามจำนวนเงิน` : fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
            <Money value={totals(items).net} sign />
          </div>
          <Card className="py-1">{items.map((t) => <TxRow key={t.id} t={t} onClick={() => setForm({ open: true, initial: t })} />)}</Card>
        </section>
      ))}

      <TxForm open={form.open} onClose={() => setForm({ open: false, initial: null })} initial={form.initial} presetType={tab === 'income' ? 'income' : 'expense'} />
    </div>
  );
}
