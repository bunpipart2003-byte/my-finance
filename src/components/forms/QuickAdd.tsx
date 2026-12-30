import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Delete, Repeat, SlidersHorizontal } from 'lucide-react';
import { Sheet } from '../ui';
import { CatIcon } from '../CatIcon';
import { defaultWalletId, walletField } from '../WalletPicker';
import { TxForm, type TxPrefill } from './TxForm';
import { useSave } from './useSave';
import { budgetWarn } from './budgetWarn';
import { useData } from '../../context/DataContext';
import { useUi } from '../../context/UiContext';
import { clsx, money, uuid } from '../../lib/format';
import type { TxType } from '../../lib/types';

const lastUsed = (k: string): string | null => { try { return localStorage.getItem(`mf_last_${k}`); } catch { return null; } };
const saveLast = (k: string, v: string) => { try { localStorage.setItem(`mf_last_${k}`, v); } catch { /* ignore */ } };

/** เพิ่มรายการด่วน: แป้นตัวเลขใหญ่ เลือกหมวดเป็นไอคอน แล้วกดบันทึก (ใช้เวลาปัจจุบันและบัญชีล่าสุด)
 *  ต้องการรายละเอียดเพิ่ม (วันที่ โน้ต ใบเสร็จ บัญชี) กด "รายละเอียด" เพื่อเปิดฟอร์มเต็มพร้อมค่าที่กรอกไว้ */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, walletReady, create } = useData();
  const { toast } = useUi();
  const { busy, run } = useSave();
  const [type, setType] = useState<TxType>('expense');
  const [amt, setAmt] = useState('');
  const [cat, setCat] = useState('');
  const [ref, setRef] = useState(uuid());
  const [full, setFull] = useState<{ type: TxType; prefill: TxPrefill } | null>(null);
  const [done, setDone] = useState(false);
  // หมวดที่ใช้ล่าสุดขึ้นก่อน (ดูจากรายการจริง) ที่เหลือเรียงตามเดิม
  const cats = useMemo(() => {
    const all = type === 'income' ? data.incomeCategories : data.expenseCategories;
    const recent: string[] = [];
    for (const t of data.transactions) {
      if (t.type !== type) continue;
      const id = type === 'income' ? t.income_category_id : t.expense_category_id;
      if (id && !recent.includes(id)) recent.push(id);
      if (recent.length >= 8) break;
    }
    return [...recent.map((id) => all.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c), ...all.filter((c) => !recent.includes(c.id))];
  }, [type, data.incomeCategories, data.expenseCategories, data.transactions]);
  const last = data.transactions[0];
  const lastCatName = last ? (last.type === 'income' ? data.incomeCategories : data.expenseCategories).find((c) => c.id === (last.type === 'income' ? last.income_category_id : last.expense_category_id))?.name : null;
  useEffect(() => { if (open) { setAmt(''); setRef(uuid()); setDone(false); } }, [open]);
  const pendingCat = useRef<string | null>(null);
  useEffect(() => {
    const p = pendingCat.current; pendingCat.current = null;
    if (p && cats.some((c) => c.id === p)) { setCat(p); return; }
    setCat((cur) => (cur && cats.some((c) => c.id === cur) ? cur : (() => { const l = lastUsed(`cat_${type}`); return l && cats.some((c) => c.id === l) ? l : cats[0]?.id ?? ''; })()));
  }, [type, cats]);
  const value = useMemo(() => (amt ? Number(amt) : 0), [amt]);

  const press = (k: string) => {
    setAmt((a) => {
      if (k === 'del') return a.slice(0, -1);
      if (k === '.') return a.includes('.') ? a : (a || '0') + '.';
      if (a.includes('.') && a.split('.')[1].length >= 2) return a;
      if (a.replace('.', '').length >= 11) return a;
      return a === '0' ? k : a + k;
    });
  };
  async function save() {
    if (!(value > 0)) return toast('กรุณาใส่จำนวนเงินมากกว่า 0', 'warn');
    if (!cat) return toast('กรุณาเลือกหมวดหมู่', 'warn');
    const when = new Date();
    const lw = lastUsed('wallet');
    const wallet = lw && data.wallets.some((w) => w.id === lw && !w.archived) ? lw : defaultWalletId(data);
    const ok = await run(() => create('transactions', {
      type, amount: value, occurred_at: when.toISOString(), note: null, receipt_path: null,
      income_category_id: type === 'income' ? cat : null, expense_category_id: type === 'expense' ? cat : null,
      ...walletField(walletReady, wallet), client_ref: ref,
    }), `บันทึก${type === 'income' ? 'รายรับ' : 'รายจ่าย'} ${money(value)} บาทแล้ว`);
    if (!ok) return;
    saveLast(`cat_${type}`, cat);
    if (type === 'expense') budgetWarn(data, cat, value, when, toast);
    setDone(true);
    setTimeout(onClose, 650);
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];
  return (<>
    <Sheet open={open && !full} onClose={onClose} title="เพิ่มรายการด่วน">
      <div className="relative">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5">
          {(['expense', 'income'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setType(t)} className={clsx('h-11 rounded-xl text-sm font-semibold transition', type === t ? (t === 'expense' ? 'bg-orange-500 text-white' : 'bg-emerald-500 text-white') : 'text-neutral-500')}>{t === 'expense' ? 'รายจ่าย' : 'รายรับ'}</button>
          ))}
        </div>
        {last && lastCatName && !amt && (
          <button type="button" onClick={() => { setType(last.type); setAmt(String(Number(last.amount))); const c = (last.type === 'income' ? last.income_category_id : last.expense_category_id) ?? ''; pendingCat.current = c; setCat(c); }}
            className="mx-auto mb-2 flex max-w-full items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
            <Repeat size={13} /><span className="truncate">ทำซ้ำล่าสุด: {lastCatName} {money(Number(last.amount))} บาท</span>
          </button>
        )}
        <p className={clsx('num text-center text-[44px] font-extrabold leading-none tabular-nums', type === 'expense' ? 'text-orange-600 dark:text-orange-300' : 'text-emerald-600 dark:text-emerald-300')} aria-live="polite">
          {amt ? Number(amt.endsWith('.') ? amt.slice(0, -1) : amt).toLocaleString('th-TH', { maximumFractionDigits: 2 }) + (amt.endsWith('.') ? '.' : '') : '0'}<span className="ml-1 text-xl text-neutral-400">฿</span>
        </p>
        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1" data-noswipe>
          {cats.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(c.id)} className={clsx('flex w-16 flex-none flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] transition', cat === c.id ? 'bg-brand-500/15 ring-2 ring-brand-400' : '')}>
              <CatIcon name={c.name} income={type === 'income'} size={40} /><span className="w-full truncate text-center">{c.name}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {keys.map((k) => (
            <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'del' ? 'ลบตัวเลข' : k}
              className="grid h-14 place-items-center rounded-2xl bg-black/[.04] text-2xl font-semibold tabular-nums transition active:scale-95 active:bg-black/10 dark:bg-white/[.06] dark:active:bg-white/15">
              {k === 'del' ? <Delete size={24} /> : k}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => setFull({ type, prefill: { amount: value || undefined, categoryId: cat || null } })} className="flex h-14 items-center gap-1.5 rounded-2xl px-4 text-sm font-semibold text-brand-700 ring-1 ring-brand-400/40 dark:text-brand-300"><SlidersHorizontal size={17} />รายละเอียด</button>
          <button type="button" disabled={busy || done} onClick={save} className="btn-primary flex h-14 items-center justify-center gap-2 rounded-2xl text-lg font-bold disabled:opacity-60"><Check size={22} />บันทึก</button>
        </div>
        {done && (
          <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-white/90 dark:bg-ink-850/90" aria-hidden="true">
            <span className="grid h-20 w-20 animate-pop place-items-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_10px_rgb(16_185_129/.18)]"><Check size={42} strokeWidth={3} /></span>
          </div>
        )}
      </div>
    </Sheet>
    <TxForm open={!!full} onClose={() => { setFull(null); onClose(); }} presetType={full?.type ?? 'expense'} prefill={full?.prefill ?? null} />
  </>);
}
