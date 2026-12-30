import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Card, Empty, Fab, Input, Money, PageHeader, Select, Seg, Spinner, Stepper } from '../components/ui';
import { TxRow } from '../components/TxRow';
import { TxForm } from '../components/forms/TxForm';
import { totals, txDateKey, txMonthKey } from '../lib/calc';
import { fmtDate, fmtMonth, monthKey, shiftMonth } from '../lib/format';
import { catName } from '../lib/selectors';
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
  const [form, setForm] = useState<{ open: boolean; initial: Transaction | null }>({ open: false, initial: null });

  const cats = tab === 'income' ? data.incomeCategories : tab === 'expense' ? data.expenseCategories : [];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.transactions.filter((t) =>
      (tab === 'all' || t.type === tab) &&
      (allTime || txMonthKey(t.occurred_at) === month) &&
      (!cat || t.income_category_id === cat || t.expense_category_id === cat) &&
      (!s || (t.note ?? '').toLowerCase().includes(s) || catName(data, t).toLowerCase().includes(s) || String(t.amount).includes(s.replace(/,/g, ''))));
  }, [data, tab, month, allTime, q, cat]);

  const sum = totals(list);
  const groups = useMemo(() => {
    const g = new Map<string, Transaction[]>();
    for (const t of list) { const k = txDateKey(t.occurred_at); g.set(k, [...(g.get(k) ?? []), t]); }
    return [...g.entries()];
  }, [list]);

  const setTab = (v: Tab) => { setCat(''); setParams(v === 'all' ? {} : { type: v }, { replace: true }); };

  return (
    <div>
      <PageHeader title="รายรับ-รายจ่าย" />
      <Seg value={tab} onChange={setTab} options={[{ value: 'all', label: 'ทั้งหมด' }, { value: 'income', label: 'รายรับ' }, { value: 'expense', label: 'รายจ่าย' }]} />
      <div className="relative mb-3">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา หมวด หมายเหตุ หรือจำนวนเงิน" className="pl-11" type="search" />
      </div>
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
      </div>
      {!allTime && <Stepper label={fmtMonth(month)} onPrev={() => setMonth(shiftMonth(month, -1))} onNext={() => setMonth(shiftMonth(month, 1))} />}

      <Card className="mb-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div><p className="text-xs text-neutral-500">รายรับ</p><p className="font-bold text-brand-600 dark:text-brand-300"><Money value={sum.income} /></p></div>
          <div><p className="text-xs text-neutral-500">รายจ่าย</p><p className="font-bold text-orange-600 dark:text-orange-300"><Money value={sum.expense} /></p></div>
          <div><p className="text-xs text-neutral-500">คงเหลือ</p><p className="font-bold"><Money value={sum.net} sign /></p></div>
        </div>
      </Card>

      {loading && !data.transactions.length ? <Spinner /> : groups.length === 0 ? (
        <Empty title={q || cat ? 'ไม่พบรายการที่ค้นหา' : 'ยังไม่มีรายการ'} text={q || cat ? 'ลองเปลี่ยนคำค้นหรือหมวด' : 'แตะปุ่ม + เพื่อเพิ่มรายการแรก'} />
      ) : groups.map(([d, items]) => (
        <section key={d} className="mb-3">
          <div className="mb-1 flex justify-between px-1 text-sm text-neutral-500">
            <span>{fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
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
