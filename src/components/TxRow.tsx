import { useRef, useState } from 'react';
import { Copy, Paperclip, Pencil } from 'lucide-react';
import { CatIcon } from './CatIcon';
import type { Transaction } from '../lib/types';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { catName } from '../lib/selectors';
import { deleteReceipt } from '../services/receipts';
import { thaiError } from '../lib/supabase';
import { tap } from '../lib/haptics';
import { uuid } from '../lib/format';
import { budgetWarn } from './forms/budgetWarn';
import { Button, ConfirmButton, Money, Sheet } from './ui';

/** แถวรายการ: แตะเพื่อแก้ไข กดค้างเพื่อเปิดเมนูแก้ไขหรือลบ */
export function TxRow({ t, onClick }: { t: Transaction; onClick?: () => void }) {
  const { data, remove, create, walletReady } = useData();
  const { toast } = useUi();
  const inc = t.type === 'income';
  const time = new Date(t.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const [menu, setMenu] = useState(false);
  const timer = useRef<number | null>(null), start = useRef({ x: 0, y: 0 }), longed = useRef(false);
  const cancel = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  // ปัดซ้ายเพื่อเปิดปุ่ม แก้ไข / ทำซ้ำ / ลบ (ปัดบนแถวนี้ไม่เปลี่ยนเดือน)
  const W = 192;
  const [dx, setDx] = useState(0), [drag, setDrag] = useState(false);
  const sw = useRef<{ x: number; y: number; base: number; dir: 'h' | 'v' | null }>({ x: 0, y: 0, base: 0, dir: null });
  const repeat = async () => {
    setDx(0); setMenu(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return toast('ตอนนี้ไม่มีอินเทอร์เน็ต ยังบันทึกไม่ได้', 'warn');
    try {
      const when = new Date();
      await create('transactions', { type: t.type, amount: Number(t.amount), occurred_at: when.toISOString(), note: t.note, receipt_path: null,
        income_category_id: t.income_category_id, expense_category_id: t.expense_category_id, ...(walletReady && t.wallet_id ? { wallet_id: t.wallet_id } : {}), client_ref: uuid() });
      tap(); toast(`ทำซ้ำ${inc ? 'รายรับ' : 'รายจ่าย'} ${Number(t.amount).toLocaleString('th-TH', { maximumFractionDigits: 2 })} บาทแล้ว (เวลาตอนนี้)`);
      if (!inc && t.expense_category_id) budgetWarn(data, t.expense_category_id, Number(t.amount), when, toast);
    } catch (e) { toast(thaiError(e), 'err'); }
  };
  return (<>
    <div className="relative overflow-hidden rounded-2xl" data-noswipe>
    <div className="absolute inset-y-0 right-0 flex items-stretch gap-1 py-1" style={{ width: W }} aria-hidden={dx === 0}>
      {onClick && <button type="button" tabIndex={dx ? 0 : -1} onClick={() => { setDx(0); onClick(); }} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-brand-500/15 text-[11px] font-semibold text-brand-700 dark:text-brand-300"><Pencil size={17} />แก้ไข</button>}
      <button type="button" tabIndex={dx ? 0 : -1} onClick={() => void repeat()} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-emerald-500/15 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><Copy size={17} />ทำซ้ำ</button>
      <button type="button" tabIndex={dx ? 0 : -1} onClick={() => { setDx(0); setMenu(true); }} className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-rose-500/15 text-[11px] font-semibold text-rose-600 dark:text-rose-300">ลบ</button>
    </div>
    <button
      onTouchStart={(e) => { const p = e.touches[0]; sw.current = { x: p.clientX, y: p.clientY, base: dx, dir: null }; }}
      onTouchMove={(e) => {
        const p = e.touches[0], mx = p.clientX - sw.current.x, my = p.clientY - sw.current.y;
        if (!sw.current.dir) { if (Math.abs(mx) < 8 && Math.abs(my) < 8) return; sw.current.dir = Math.abs(mx) > Math.abs(my) ? 'h' : 'v'; }
        if (sw.current.dir !== 'h') return;
        cancel(); setDrag(true); setDx(Math.max(-W, Math.min(0, sw.current.base + mx)));
      }}
      onTouchEnd={() => { if (sw.current.dir === 'h') { longed.current = true; setDrag(false); setDx((d) => (d < -W / 3 ? -W : 0)); } sw.current.dir = null; }}
      style={{ transform: `translateX(${dx}px)`, transition: drag ? 'none' : 'transform .22s cubic-bezier(.2,.9,.3,1)' }}
      onClick={() => { if (longed.current) { longed.current = false; return; } if (dx) { setDx(0); return; } onClick?.(); }}
      onPointerDown={(e) => { longed.current = false; start.current = { x: e.clientX, y: e.clientY }; cancel(); timer.current = window.setTimeout(() => { longed.current = true; tap(); setMenu(true); }, 480); }}
      onPointerMove={(e) => { if (Math.abs(e.clientX - start.current.x) > 10 || Math.abs(e.clientY - start.current.y) > 10) cancel(); }}
      onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className="relative flex w-full select-none items-center gap-3 rounded-2xl bg-white px-1 py-2.5 text-left active:bg-neutral-50 dark:bg-ink-850 dark:active:bg-ink-800">
      <CatIcon name={catName(data, t)} income={inc} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium">{catName(data, t)}{t.receipt_path && <Paperclip size={13} className="text-neutral-400" />}</span>
        <span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span>
      </span>
      <Money value={inc ? t.amount : -t.amount} sign className={`num whitespace-nowrap font-bold ${inc ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300'}`} />
    </button>
    </div>
    <Sheet open={menu} onClose={() => setMenu(false)} title="จัดการรายการ">
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-black/5 p-3 dark:bg-white/5">
        <CatIcon name={catName(data, t)} income={inc} />
        <span className="min-w-0 flex-1"><span className="block font-semibold">{catName(data, t)}</span><span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span></span>
        <Money value={inc ? t.amount : -t.amount} sign className={`num font-bold ${inc ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300'}`} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {onClick && <Button variant="soft" onClick={() => { setMenu(false); onClick(); }}><Pencil size={17} />แก้ไข</Button>}
        <Button variant="soft" onClick={() => void repeat()}><Copy size={17} />ทำซ้ำ (เวลาตอนนี้)</Button>
        <ConfirmButton className={onClick ? 'col-span-2' : ''} onConfirm={async () => {
          try { await remove('transactions', t.id); if (t.receipt_path) await deleteReceipt(t.receipt_path).catch(() => {}); setMenu(false); toast('ลบรายการแล้ว'); }
          catch (e) { toast(thaiError(e), 'err'); }
        }}>ลบรายการนี้</ConfirmButton>
      </div>
    </Sheet>
  </>);
}
