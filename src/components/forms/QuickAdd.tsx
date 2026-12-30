import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Delete, Repeat, SlidersHorizontal, Sparkles, Star } from 'lucide-react';
import { Sheet } from '../ui';
import { CatIcon } from '../CatIcon';
import { defaultWalletId, walletField } from '../WalletPicker';
import { TxForm, type TxPrefill } from './TxForm';
import { useSave } from './useSave';
import { budgetWarn } from './budgetWarn';
import { useData } from '../../context/DataContext';
import { useUi } from '../../context/UiContext';
import { clsx, money, toDateKey, uuid } from '../../lib/format';
import { parseQuick } from '../../lib/quickParse';
import type { TxType } from '../../lib/types';

const lastUsed = (k: string): string | null => { try { return localStorage.getItem(`mf_last_${k}`); } catch { return null; } };
const saveLast = (k: string, v: string) => { try { localStorage.setItem(`mf_last_${k}`, v); } catch { /* ignore */ } };
/** หมวดโปรด (กดค้างที่หมวดเพื่อปักหมุด) เก็บในเครื่อง */
const loadFav = (): string[] => { try { const v = JSON.parse(localStorage.getItem('mf_fav_cats') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
const saveFav = (v: string[]) => { try { localStorage.setItem('mf_fav_cats', JSON.stringify(v)); } catch { /* ignore */ } };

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
  const [day, setDay] = useState(''); // '' = วันนี้, หรือ YYYY-MM-DD
  const [note, setNote] = useState('');
  const [fav, setFav] = useState<string[]>(loadFav);
  const hold = useRef<{ t: number; id: string; fired: boolean } | null>(null);
  const todayKey = toDateKey(new Date());
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yKey = toDateKey(y);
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
    const favs = all.filter((c) => fav.includes(c.id));
    return [...favs, ...recent.filter((id) => !fav.includes(id)).map((id) => all.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c), ...all.filter((c) => !recent.includes(c.id) && !fav.includes(c.id))];
  }, [type, data.incomeCategories, data.expenseCategories, data.transactions, fav]);
  const toggleFav = (id: string, name: string) => {
    setFav((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; saveFav(n); toast(f.includes(id) ? `เอา ${name} ออกจากหมวดโปรดแล้ว` : `ปักหมุด ${name} เป็นหมวดโปรดแล้ว`, 'info'); return n; });
  };
  // พิมพ์สั้น ๆ เช่น "กาแฟ 65" หรือ "เงินเดือน 25000" แล้วแตะเพื่อกรอกให้
  const guess = useMemo(() => {
    if (!note.trim()) return null;
    const kw = /\b(expense|income)\b|รายจ่าย|รายรับ/gi;
    const isInc = /\bincome\b|รายรับ/i.test(note), isExp = /\bexpense\b|รายจ่าย/i.test(note);
    const g = parseQuick(note.replace(kw, ' ').replace(/\s+/g, ' ').trim(), { income: data.incomeCategories.map((c) => c.name), expense: data.expenseCategories.map((c) => c.name) });
    if (!g.amount) return null;
    if (isInc !== isExp) { g.type = isInc ? 'income' : 'expense'; if (g.categoryName && !(isInc ? data.incomeCategories : data.expenseCategories).some((c) => c.name === g.categoryName)) g.categoryName = null; }
    const list = g.type === 'income' ? data.incomeCategories : data.expenseCategories;
    const c = g.categoryName ? list.find((x) => x.name === g.categoryName) : undefined;
    return { ...g, catId: c?.id ?? null, catName: c?.name ?? null };
  }, [note, data.incomeCategories, data.expenseCategories]);
  const applyGuess = () => {
    if (!guess) return;
    setType(guess.type); setAmt(String(guess.amount));
    if (guess.catId) { pendingCat.current = guess.catId; setCat(guess.catId); }
    setNote(guess.note);
  };
  const last = data.transactions[0];
  const lastCatName = last ? (last.type === 'income' ? data.incomeCategories : data.expenseCategories).find((c) => c.id === (last.type === 'income' ? last.income_category_id : last.expense_category_id))?.name : null;
  useEffect(() => { if (open) { setAmt(''); setRef(uuid()); setDone(false); setDay(''); setNote(''); } }, [open]);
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
    if (day && day !== todayKey) { const [yy, mm, dd] = day.split('-').map(Number); when.setFullYear(yy, mm - 1, dd); }
    const lw = lastUsed('wallet');
    const wallet = lw && data.wallets.some((w) => w.id === lw && !w.archived) ? lw : defaultWalletId(data);
    const ok = await run(() => create('transactions', {
      type, amount: value, occurred_at: when.toISOString(), note: note.trim() || null, receipt_path: null,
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
            <button key={c.id} type="button"
              onPointerDown={() => { const h = { t: 0, id: c.id, fired: false }; h.t = window.setTimeout(() => { h.fired = true; toggleFav(c.id, c.name); }, 550); hold.current = h; }}
              onPointerUp={() => { if (hold.current) clearTimeout(hold.current.t); }} onPointerLeave={() => { if (hold.current) clearTimeout(hold.current.t); }} onPointerCancel={() => { if (hold.current) clearTimeout(hold.current.t); }}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => { if (hold.current?.fired && hold.current.id === c.id) { hold.current = null; return; } setCat(c.id); }}
              className={clsx('relative flex w-16 flex-none select-none flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] transition', cat === c.id ? 'bg-brand-500/15 ring-2 ring-brand-400' : '')}>
              {fav.includes(c.id) && <Star size={12} className="absolute right-1 top-1 fill-amber-400 text-amber-400" aria-label="หมวดโปรด" />}
              <CatIcon name={c.name} income={type === 'income'} size={40} /><span className="w-full truncate text-center">{c.name}</span>
            </button>
          ))}
        </div>
        <p className="mt-1 text-center text-[11px] text-neutral-400">กดค้างที่หมวดเพื่อปักหมุดเป็นหมวดโปรด</p>
        <div className="mt-2 flex items-center gap-1.5" data-noswipe>
          {[{ k: '', l: 'วันนี้' }, { k: yKey, l: 'เมื่อวาน' }].map((o) => (
            <button key={o.l} type="button" onClick={() => setDay(o.k)} className={clsx('h-9 rounded-full px-3 text-xs font-semibold transition', (day || '') === o.k || (o.k === '' && day === todayKey) ? 'bg-brand-500 text-white' : 'bg-black/5 dark:bg-white/10')}>{o.l}</button>
          ))}
          <label className={clsx('relative flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-full px-3 text-xs font-semibold', day && day !== yKey && day !== todayKey ? 'bg-brand-500 text-white' : 'bg-black/5 dark:bg-white/10')}>
            <CalendarDays size={14} className="flex-none" /><span className="truncate">{day && day !== yKey && day !== todayKey ? new Date(day + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : 'เลือกวัน'}</span>
            <input type="date" value={day || todayKey} max={todayKey} onChange={(e) => setDay(e.target.value === todayKey ? '' : e.target.value)} className="absolute inset-0 opacity-0" aria-label="เลือกวันที่" />
          </label>
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="หมายเหตุ (ไม่บังคับ) หรือพิมพ์ เช่น กาแฟ 65"
          className="mt-2 h-11 w-full rounded-2xl bg-black/[.04] px-4 text-sm outline-none ring-brand-400 focus:ring-2 dark:bg-white/[.06]" aria-label="หมายเหตุ" />
        {guess && !(amt && Number(amt) === guess.amount && guess.type === type) && (
          <button type="button" onClick={applyGuess} className="mt-2 flex w-full items-center gap-2 rounded-2xl bg-brand-500/10 px-3 py-2 text-left text-xs font-semibold text-brand-700 dark:text-brand-300">
            <Sparkles size={14} className="flex-none" /><span className="truncate">แตะเพื่อใส่: {guess.type === 'income' ? 'รายรับ' : 'รายจ่าย'} {money(guess.amount ?? 0)} บาท{guess.catName ? ` · ${guess.catName}` : ''}</span>
          </button>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {keys.map((k) => (
            <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'del' ? 'ลบตัวเลข' : k}
              className="grid h-12 place-items-center rounded-2xl bg-black/[.04] text-2xl font-semibold tabular-nums transition active:scale-95 active:bg-black/10 dark:bg-white/[.06] dark:active:bg-white/15">
              {k === 'del' ? <Delete size={24} /> : k}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => setFull({ type, prefill: { amount: value || undefined, categoryId: cat || null, note: note.trim() || undefined } })} className="flex h-14 items-center gap-1.5 rounded-2xl px-4 text-sm font-semibold text-brand-700 ring-1 ring-brand-400/40 dark:text-brand-300"><SlidersHorizontal size={17} />รายละเอียด</button>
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
