import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Tag, Trash2, X } from 'lucide-react';
import { CatIcon } from '../CatIcon';
import { ConfirmButton, Money, Select } from '../ui';
import { useData } from '../../context/DataContext';
import { useUi } from '../../context/UiContext';
import { deleteReceipt } from '../../services/receipts';
import { clsx } from '../../lib/format';
import type { Transaction } from '../../lib/types';

type Key = 'date' | 'cat' | 'note' | 'wallet' | 'amount';

/** ตารางรายการแบบเต็มสำหรับจอคอม: เรียงคอลัมน์ได้ เลือกหลายรายการเพื่อลบหรือเปลี่ยนหมวดพร้อมกัน (มีกล่องยืนยันทุกครั้ง) */
export function TxTable({ list, onOpen }: { list: Transaction[]; onOpen: (t: Transaction) => void }) {
  const { data, walletReady, offline, remove, update } = useData();
  const { toast } = useUi();
  const [key, setKey] = useState<Key>('date');
  const [asc, setAsc] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [newCat, setNewCat] = useState('');
  const catName = (t: Transaction) => (t.type === 'income' ? data.incomeCategories.find((c) => c.id === t.income_category_id) : data.expenseCategories.find((c) => c.id === t.expense_category_id))?.name ?? 'ไม่ระบุหมวด';
  const walletName = (t: Transaction) => data.wallets.find((w) => w.id === t.wallet_id)?.name ?? data.wallets.find((w) => w.is_default)?.name ?? '';
  const rows = useMemo(() => {
    const v = (t: Transaction): string | number => key === 'amount' ? (t.type === 'income' ? 1 : -1) * Number(t.amount) : key === 'cat' ? catName(t) : key === 'note' ? t.note ?? '' : key === 'wallet' ? walletName(t) : t.occurred_at;
    return [...list].sort((a, b) => { const x = v(a), y = v(b); const c = typeof x === 'number' ? x - (y as number) : String(x).localeCompare(String(y), 'th'); return asc ? c : -c; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, key, asc, data]);
  const picked = rows.filter((t) => sel.has(t.id));
  const types = new Set(picked.map((t) => t.type));
  const oneType = types.size === 1 ? [...types][0] : null;
  const cats = oneType === 'income' ? data.incomeCategories : oneType === 'expense' ? data.expenseCategories : [];
  const allOn = rows.length > 0 && rows.every((t) => sel.has(t.id));
  const head = (k: Key, label: string, cls = '') => (
    <th className={clsx('px-3 py-2 font-semibold', cls)}>
      <button type="button" onClick={() => { if (key === k) setAsc(!asc); else { setKey(k); setAsc(k !== 'date' && k !== 'amount'); } }} className="inline-flex items-center gap-1 hover:text-brand-600">
        {label}{key === k && (asc ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
      </button>
    </th>
  );
  async function delAll() {
    let done = 0;
    for (const t of picked) { try { await remove('transactions', t.id); if (t.receipt_path) await deleteReceipt(t.receipt_path).catch(() => {}); done++; } catch { /* นับเฉพาะที่สำเร็จ */ } }
    setSel(new Set());
    toast(done === picked.length ? `ลบ ${done} รายการแล้ว` : `ลบได้ ${done} จาก ${picked.length} รายการ`, done === picked.length ? 'ok' : 'warn');
  }
  async function moveAll() {
    if (!newCat || !oneType) return;
    let done = 0;
    for (const t of picked) { try { await update('transactions', t.id, oneType === 'income' ? { income_category_id: newCat } : { expense_category_id: newCat }); done++; } catch { /* ข้าม */ } }
    setSel(new Set()); setNewCat('');
    toast(`เปลี่ยนหมวด ${done} รายการแล้ว`, done === picked.length ? 'ok' : 'warn');
  }
  return (
    <div className="neon overflow-hidden !p-0">
      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-black/5 bg-brand-500/10 px-3 py-2 text-sm dark:border-white/10">
          <span className="font-semibold">เลือก {picked.length} รายการ</span>
          <button type="button" onClick={() => setSel(new Set())} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"><X size={14} />ยกเลิก</button>
          <span className="flex-1" />
          {oneType ? (<>
            <Select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="!h-9 !w-44 !py-0 text-sm" aria-label="หมวดใหม่">
              <option value="">เลือกหมวดใหม่</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            {newCat && offline === null ? <ConfirmButton tone="primary" onConfirm={moveAll} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3 font-semibold text-white"><Tag size={14} />เปลี่ยนหมวด {picked.length} รายการ</ConfirmButton>
              : <span className="text-xs text-neutral-500">{offline !== null ? 'ออฟไลน์อยู่ แก้ไขไม่ได้' : 'เลือกหมวดก่อน'}</span>}
          </>) : <span className="text-xs text-neutral-500">เลือกเฉพาะรายรับหรือรายจ่ายอย่างเดียว ถึงจะเปลี่ยนหมวดได้</span>}
          {offline === null && <ConfirmButton onConfirm={delAll} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-500 px-3 font-semibold text-white"><Trash2 size={14} />ลบ {picked.length} รายการ</ConfirmButton>}
        </div>
      )}
      <table className="w-full text-left text-sm">
        <thead className="bg-black/[.03] text-xs text-neutral-500 dark:bg-white/[.04]">
          <tr>
            <th className="w-10 px-3 py-2"><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(rows.map((t) => t.id)))} aria-label="เลือกทั้งหมด" className="h-4 w-4 accent-[rgb(var(--b-500))]" /></th>
            {head('date', 'วันที่')}{head('cat', 'หมวด')}{head('note', 'หมายเหตุ')}{walletReady && head('wallet', 'บัญชี')}{head('amount', 'จำนวนเงิน', 'text-right')}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} onClick={() => onOpen(t)} className={clsx('cursor-pointer border-t border-black/5 transition-colors hover:bg-brand-500/5 dark:border-white/[.06]', sel.has(t.id) && 'bg-brand-500/10')}>
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(t.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); return n; })} aria-label="เลือกรายการ" className="h-4 w-4 accent-[rgb(var(--b-500))]" /></td>
              <td className="whitespace-nowrap px-3 py-2 text-neutral-500">{new Date(t.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
              <td className="px-3 py-2"><span className="flex items-center gap-2"><CatIcon name={catName(t)} income={t.type === 'income'} size={26} /><span className="truncate font-medium">{catName(t)}</span></span></td>
              <td className="max-w-[16rem] truncate px-3 py-2 text-neutral-600 dark:text-neutral-300">{t.note || <span className="text-neutral-400">-</span>}</td>
              {walletReady && <td className="whitespace-nowrap px-3 py-2 text-neutral-500">{walletName(t)}</td>}
              <td className={clsx('num whitespace-nowrap px-3 py-2 text-right font-semibold', t.type === 'income' ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300')}><Money value={t.type === 'income' ? Number(t.amount) : -Number(t.amount)} sign /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
