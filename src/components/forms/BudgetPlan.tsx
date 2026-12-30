import { useEffect, useMemo, useState } from 'react';
import { Copy, Wand2 } from 'lucide-react';
import { ConfirmButton, Input, Money, Sheet } from '../ui';
import { CatIcon } from '../CatIcon';
import { useData } from '../../context/DataContext';
import { useUi } from '../../context/UiContext';
import { txMonthKey } from '../../lib/calc';
import { fmtMonth, parseAmount, shiftMonth } from '../../lib/format';
import { thaiError } from '../../lib/supabase';

/** วางแผนงบทั้งเดือนในตารางเดียว: ใส่งบทุกหมวดทีเดียว คัดลอกจากเดือนก่อน หรือใช้ยอดที่ใช้จริงเดือนก่อน แล้วยืนยันก่อนบันทึก */
export function BudgetPlan({ open, onClose, month }: { open: boolean; onClose: () => void; month: string }) {
  const { data, create, update, remove, offline } = useData();
  const { toast } = useUi();
  const prev = shiftMonth(month, -1);
  const rows = useMemo(() => [{ id: '', name: 'งบรวมทั้งเดือน' }, ...data.expenseCategories.map((c) => ({ id: c.id, name: c.name }))], [data.expenseCategories]);
  const find = (m: string, id: string) => data.budgets.find((b) => b.month.slice(0, 7) === m && (b.expense_category_id ?? '') === id);
  const spentPrev = useMemo(() => {
    const out = new Map<string, number>(); let total = 0;
    for (const t of data.transactions) if (t.type === 'expense' && txMonthKey(t.occurred_at) === prev) { const a = Number(t.amount); total += a; out.set(t.expense_category_id ?? '-', (out.get(t.expense_category_id ?? '-') ?? 0) + a); }
    out.set('', total); return out;
  }, [data.transactions, prev]);
  const [val, setVal] = useState<Record<string, string>>({});
  useEffect(() => { if (open) setVal(Object.fromEntries(rows.map((r) => [r.id, find(month, r.id) ? String(Number(find(month, r.id)!.amount)) : '']))); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, month]);
  const plan = rows.map((r) => {
    const cur = find(month, r.id), v = val[r.id]?.trim() ? parseAmount(val[r.id]) : 0;
    const amount = Number.isNaN(v) ? NaN : v;
    return { ...r, cur, amount, act: Number.isNaN(amount) ? 'bad' : cur ? (amount > 0 ? (Number(cur.amount) !== amount ? 'edit' : 'same') : 'del') : amount > 0 ? 'add' : 'same' };
  });
  const n = { add: plan.filter((p) => p.act === 'add').length, edit: plan.filter((p) => p.act === 'edit').length, del: plan.filter((p) => p.act === 'del').length, bad: plan.filter((p) => p.act === 'bad').length };
  const fill = (fn: (id: string) => number | null) => setVal((v) => ({ ...v, ...Object.fromEntries(rows.map((r) => { const x = fn(r.id); return [r.id, x ? String(x) : v[r.id] ?? '']; })) }));
  async function save() {
    try {
      for (const p of plan) {
        if (p.act === 'add') await create('budgets', { month: month + '-01', expense_category_id: p.id || null, amount: p.amount, alert_percent: 80 });
        else if (p.act === 'edit' && p.cur) await update('budgets', p.cur.id, { amount: p.amount });
        else if (p.act === 'del' && p.cur) await remove('budgets', p.cur.id);
      }
      toast('บันทึกงบเดือนนี้แล้ว'); onClose();
    } catch (e) { toast(thaiError(e), 'err'); }
  }
  return (
    <Sheet open={open} onClose={onClose} title={`วางแผนงบ ${fmtMonth(month)}`}>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => fill((id) => { const b = find(prev, id); return b ? Number(b.amount) : null; })} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black/5 px-3 text-sm font-medium dark:bg-white/10"><Copy size={14} />คัดลอกงบเดือนก่อน</button>
        <button type="button" onClick={() => fill((id) => { const s = spentPrev.get(id || '') ?? 0; return s > 0 ? Math.ceil(s / 100) * 100 : null; })} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black/5 px-3 text-sm font-medium dark:bg-white/10"><Wand2 size={14} />ใช้ยอดใช้จริงเดือนก่อน</button>
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-neutral-500"><tr><th className="py-1.5">หมวด</th><th className="py-1.5 text-right">ใช้จริงเดือนก่อน</th><th className="w-32 py-1.5 pl-2 text-right">งบเดือนนี้</th></tr></thead>
        <tbody>
          {plan.map((p) => (
            <tr key={p.id || 'all'} className="border-t border-black/5 dark:border-white/[.06]">
              <td className="py-1.5"><span className="flex items-center gap-2">{p.id ? <CatIcon name={p.name} size={24} /> : null}<span className={p.id ? '' : 'font-semibold'}>{p.name}</span></span></td>
              <td className="num py-1.5 text-right text-neutral-500"><Money value={spentPrev.get(p.id || '') ?? 0} /></td>
              <td className="py-1.5 pl-2"><Input inputMode="decimal" value={val[p.id] ?? ''} onChange={(e) => setVal({ ...val, [p.id]: e.target.value })} placeholder="ไม่ตั้ง" className={`!h-9 text-right ${p.act === 'bad' ? 'ring-2 ring-rose-400' : ''}`} aria-label={`งบ ${p.name}`} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-neutral-500">ลบตัวเลขออกเพื่อยกเลิกงบหมวดนั้น งบใหม่เตือนเมื่อใช้ถึง 80%</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-sm text-neutral-600 dark:text-neutral-300">{n.bad ? `มี ${n.bad} ช่องที่ตัวเลขไม่ถูกต้อง` : `เพิ่ม ${n.add} · แก้ ${n.edit} · ยกเลิก ${n.del} หมวด`}</span>
        {offline !== null ? <span className="text-sm text-amber-600">ออฟไลน์อยู่ บันทึกไม่ได้</span>
          : <ConfirmButton tone="primary" onConfirm={save} className={`btn-primary inline-flex h-11 items-center rounded-2xl px-5 font-semibold ${n.bad || !(n.add + n.edit + n.del) ? 'pointer-events-none opacity-50' : ''}`}>บันทึกงบ</ConfirmButton>}
      </div>
    </Sheet>
  );
}
