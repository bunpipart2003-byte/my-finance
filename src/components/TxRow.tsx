import { useRef, useState } from 'react';
import { Paperclip, Pencil } from 'lucide-react';
import { CatIcon } from './CatIcon';
import type { Transaction } from '../lib/types';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { catName } from '../lib/selectors';
import { deleteReceipt } from '../services/receipts';
import { thaiError } from '../lib/supabase';
import { tap } from '../lib/haptics';
import { Button, ConfirmButton, Money, Sheet } from './ui';

/** แถวรายการ: แตะเพื่อแก้ไข กดค้างเพื่อเปิดเมนูแก้ไขหรือลบ */
export function TxRow({ t, onClick }: { t: Transaction; onClick?: () => void }) {
  const { data, remove } = useData();
  const { toast } = useUi();
  const inc = t.type === 'income';
  const time = new Date(t.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const [menu, setMenu] = useState(false);
  const timer = useRef<number | null>(null), start = useRef({ x: 0, y: 0 }), longed = useRef(false);
  const cancel = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  return (<>
    <button
      onClick={() => { if (longed.current) { longed.current = false; return; } onClick?.(); }}
      onPointerDown={(e) => { longed.current = false; start.current = { x: e.clientX, y: e.clientY }; cancel(); timer.current = window.setTimeout(() => { longed.current = true; tap(); setMenu(true); }, 480); }}
      onPointerMove={(e) => { if (Math.abs(e.clientX - start.current.x) > 10 || Math.abs(e.clientY - start.current.y) > 10) cancel(); }}
      onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className="flex w-full select-none items-center gap-3 rounded-2xl px-1 py-2.5 text-left transition active:bg-black/[.03] dark:active:bg-white/5">
      <CatIcon name={catName(data, t)} income={inc} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 font-medium">{catName(data, t)}{t.receipt_path && <Paperclip size={13} className="text-neutral-400" />}</span>
        <span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span>
      </span>
      <Money value={inc ? t.amount : -t.amount} sign className={`num whitespace-nowrap font-bold ${inc ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300'}`} />
    </button>
    <Sheet open={menu} onClose={() => setMenu(false)} title="จัดการรายการ">
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-black/5 p-3 dark:bg-white/5">
        <CatIcon name={catName(data, t)} income={inc} />
        <span className="min-w-0 flex-1"><span className="block font-semibold">{catName(data, t)}</span><span className="block truncate text-xs text-neutral-500">{time}{t.note ? ` · ${t.note}` : ''}</span></span>
        <Money value={inc ? t.amount : -t.amount} sign className={`num font-bold ${inc ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300'}`} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {onClick && <Button variant="soft" onClick={() => { setMenu(false); onClick(); }}><Pencil size={17} />แก้ไข</Button>}
        <ConfirmButton className={onClick ? '' : 'col-span-2'} onConfirm={async () => {
          try { await remove('transactions', t.id); if (t.receipt_path) await deleteReceipt(t.receipt_path).catch(() => {}); setMenu(false); toast('ลบรายการแล้ว'); }
          catch (e) { toast(thaiError(e), 'err'); }
        }}>ลบรายการนี้</ConfirmButton>
      </div>
    </Sheet>
  </>);
}
