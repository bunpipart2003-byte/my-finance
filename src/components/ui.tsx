import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { useSwipe } from '../lib/useSwipe';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { clsx, money } from '../lib/format';
import { useData } from '../context/DataContext';
import { Mascot } from './Mascot';
import { MediaFigure, useCardMedia } from './Media';
import { useCharacter } from '../context/CharacterContext';

export type Glow = 'green' | 'purple' | 'cyan' | 'pink' | 'yellow';
export function Card({ className, children, onClick, glow = 'green', media }: { className?: string; children: ReactNode; onClick?: () => void; glow?: Glow; media?: string | string[] }) {
  const C = onClick ? 'button' : 'div';
  const fm = useCardMedia(media);
  return (
    <C onClick={onClick} className={clsx('neon block w-full p-4 text-left animate-rise', `glow-${glow}`, onClick && 'press', fm.cls, className)}>
      {fm.layer}{children}
    </C>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft'; loading?: boolean; block?: boolean };
export function Button({ variant = 'primary', loading, block, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-5 font-semibold transition disabled:opacity-50',
        variant !== 'primary' && 'press',
        variant === 'primary' && 'btn-primary text-white active:scale-[.97]',
        variant === 'soft' && 'bg-brand-50 text-brand-700 dark:bg-brand-400/[.1] dark:text-brand-200 dark:ring-1 dark:ring-brand-300/25',
        variant === 'ghost' && 'btn-glass text-neutral-800 dark:text-white',
        variant === 'danger' && 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400',
        block && 'w-full',
        className,
      )}
    >
      {loading && <Loader2 size={18} className="animate-spin" />}
      {children}
    </button>
  );
}

/** ปุ่มลบหรือปุ่มที่ย้อนกลับไม่ได้: กดแล้วขึ้นกล่องยืนยันกลางจอก่อน (ปุ่มย้อนกลับของมือถือปิดกล่องได้) */
export function ConfirmButton({ onConfirm, children, className, tone = 'danger', question }: { onConfirm: () => Promise<void> | void; children: ReactNode; className?: string; tone?: 'danger' | 'primary'; question?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(() => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const entry = { close: () => closeRef.current() };
    sheetStack.push(entry);
    return () => { const i = sheetStack.indexOf(entry); if (i >= 0) sheetStack.splice(i, 1); };
  }, [open]);
  return (<>
    <Button type="button" variant={tone === 'primary' ? 'primary' : 'danger'} loading={busy} className={className} onClick={() => setOpen(true)}>{children}</Button>
    {open && createPortal(
      <div className="sheet-layer sheet-top fixed inset-0 z-[95] grid place-items-center bg-black/50 px-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && setOpen(false)}>
        <div role="alertdialog" aria-modal="true" aria-label="ยืนยัน" className="w-full max-w-sm animate-pop rounded-[28px] bg-white p-6 text-center text-neutral-800 shadow-2xl dark:bg-ink-850 dark:text-white">
          <span className={clsx('mx-auto grid h-14 w-14 place-items-center rounded-full', tone === 'primary' ? 'bg-brand-500/10 text-brand-500' : 'bg-rose-500/10 text-rose-500')}><AlertTriangle size={26} /></span>
          <p className="mt-3 text-lg font-bold">{question ?? children}?</p>
          <p className="mt-1 text-sm text-neutral-500">ตรวจให้แน่ใจก่อนกดยืนยัน</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button variant={tone === 'primary' ? 'primary' : 'danger'} loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); setOpen(false); } }}>ยืนยัน</Button>
          </div>
        </div>
      </div>, document.body)}
  </>);
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-neutral-500 dark:text-neutral-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

const inputCls = 'h-12 w-full rounded-2xl border border-black/10 bg-cream-50 px-4 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-ink-700';
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(inputCls, className)} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(inputCls, className)}>{children}</select>;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(inputCls, 'h-20 py-3', className)} />;
export const MoneyInput = (p: InputHTMLAttributes<HTMLInputElement>) => <Input inputMode="decimal" autoComplete="off" placeholder="0.00" {...p} className="h-14 text-2xl font-bold" />;

/** หน้าต่างที่เปิดอยู่ (ซ้อนกันได้) ให้ปุ่มย้อนกลับของมือถือปิดอันบนสุดก่อน */
const sheetStack: { close: () => void }[] = [];
let lockCount = 0;
/** มีหน้าต่างเปิดอยู่ไหม (ใช้กันไม่ให้ซิงก์ข้อมูลตอนกำลังกรอก) */
export const anySheetOpen = () => sheetStack.length > 0;
export function closeTopSheet(): boolean { const t = sheetStack[sheetStack.length - 1]; if (!t) return false; t.close(); return true; }

/** หน้าต่างเลื่อนขึ้นจากล่าง: วาดไว้ที่ body โดยตรง จึงลอยเหนือทุกอย่าง (รวมแถบเมนูล่าง) ไม่ถูกขังในกรอบหน้า
 *  เลื่อนดูได้ทั้งแผ่น เว้นขอบจอด้านล่าง และเลื่อนช่องที่กำลังพิมพ์ขึ้นมาให้เห็นเมื่อคีย์บอร์ดเปิด */
export function Sheet({ open, onClose, title, children, top }: { open: boolean; onClose: () => void; title: string; children: ReactNode; top?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const entry = { close: () => closeRef.current() };
    sheetStack.push(entry);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && sheetStack[sheetStack.length - 1] === entry) closeRef.current(); };
    const focus = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320);
    };
    const el = ref.current;
    document.addEventListener('keydown', k);
    el?.addEventListener('focusin', focus);
    if (lockCount++ === 0) document.body.style.overflow = 'hidden';
    return () => {
      const i = sheetStack.indexOf(entry); if (i >= 0) sheetStack.splice(i, 1);
      document.removeEventListener('keydown', k);
      el?.removeEventListener('focusin', focus);
      if (--lockCount <= 0) { lockCount = 0; document.body.style.overflow = ''; }
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className={clsx('sheet-layer fixed inset-0 flex items-end justify-center bg-black/45 sm:items-center lg:items-stretch lg:justify-end lg:bg-black/30', top ? 'sheet-top z-[90]' : 'z-50')} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] max-h-[92dvh] w-full max-w-lg animate-rise overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-neutral-800 shadow-2xl dark:bg-ink-850 dark:text-white sm:rounded-3xl lg:h-full lg:max-h-none lg:max-w-md lg:animate-slidein lg:rounded-none lg:rounded-l-3xl lg:pb-6">
        <div className="sticky -top-5 z-10 -mx-5 -mt-5 mb-4 flex items-center justify-between bg-inherit px-5 pb-2 pt-5">
          <h2 className="min-w-0 truncate text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-10 w-10 flex-none place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="ปิด"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx('relative overflow-hidden rounded-2xl bg-black/[.06] dark:bg-white/[.07]', className)}><div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/10" /></div>;
}
export function Spinner({ label = 'กำลังโหลด…', rows = 5 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-3 py-2" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3"><Skeleton className="h-11 w-11 flex-none" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/3" /></div><Skeleton className="h-4 w-16" /></div>
      ))}
    </div>
  );
}

/** หน้าว่าง: ตัวละครบอกว่าเริ่มตรงไหน */
/** ภาพประกอบหน้าว่าง (วาดด้วยโค้ด สีตามธีม) ใช้เมื่อยังไม่ได้ตั้งรูปตัวละคร */
function EmptyArt() {
  return (
    <svg viewBox="0 0 160 120" className="h-28 w-40" aria-hidden="true">
      <defs><linearGradient id="ea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--b-300))" /><stop offset="1" stopColor="rgb(var(--b-600))" /></linearGradient></defs>
      <ellipse cx="80" cy="108" rx="54" ry="7" fill="rgb(var(--b-400) / .18)" />
      <rect x="34" y="34" width="92" height="64" rx="16" fill="url(#ea)" />
      <rect x="34" y="34" width="92" height="20" rx="10" fill="rgb(255 255 255 / .18)" />
      <rect x="96" y="58" width="36" height="22" rx="8" fill="rgb(var(--b-800))" />
      <circle cx="107" cy="69" r="4" fill="rgb(var(--b-100))" />
      <g className="animate-bob"><circle cx="58" cy="22" r="11" fill="#fcd34d" stroke="#f59e0b" strokeWidth="2" /><text x="58" y="26.5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#b45309">฿</text></g>
      <path d="M118 16l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z" fill="rgb(var(--b-200))" className="animate-twinkle" />
    </svg>
  );
}

export function Empty({ title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  const emptyFrame = useCardMedia('card_empty');
  const ch = useCharacter();
  return (
    <div className="flex min-h-[44vh] flex-col items-center justify-center gap-2 px-6 py-6 text-center text-neutral-500">
      <MediaFigure slot="empty" className="h-28 w-44" fallback={ch.front || ch.side ? <Mascot mood={action ? 'encourage' : 'calm'} size={92} spot="empty" /> : <EmptyArt />} />
      <div className={clsx('relative mt-1 rounded-2xl bg-cream-50 px-4 py-3 dark:bg-ink-700', emptyFrame.cls)}>{emptyFrame.layer}
        <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-cream-50 dark:bg-ink-700" />
        <p className="relative font-semibold text-neutral-700 dark:text-neutral-200">{title}</p>
        {text && <p className="relative mt-0.5 text-sm">{text}</p>}
      </div>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Progress({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'warn' | 'over' }) {
  const grown = useGrown();
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={clsx('h-full rounded-full transition-[width] duration-1000 ease-out', tone === 'brand' && 'bg-brand-500', tone === 'warn' && 'bg-amber-400', tone === 'over' && 'bg-red-500')} style={{ width: `${grown ? Math.min(100, Math.max(0, value)) : 0}%` }} />
    </div>
  );
}

/** แสดงจำนวนเงิน และซ่อนเมื่อเปิดโหมดซ่อนยอดเงิน */
export function Money({ value, sign, className, animate }: { value: number; sign?: boolean; className?: string; animate?: boolean }) {
  const { data } = useData();
  const shown = useCountUp(Number(value) || 0, animate);
  return <span className={clsx('tabular-nums', className)}>{money(animate ? shown : value, { sign, hide: data.profile?.hide_amounts })}</span>;
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** ตัวเลขวิ่งจากค่าเดิมไปค่าใหม่ */
export function useCountUp(target: number, on = true, ms = 900) {
  const [v, setV] = useState(on && !reduced() ? 0 : target);
  const from = useRef(on && !reduced() ? 0 : target);
  useEffect(() => {
    if (!on || reduced()) { setV(target); from.current = target; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3);
      setV(a + (target - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, on, ms]);
  return Math.round(v * 100) / 100;
}

/** true หลังวาดครั้งแรก ใช้ให้แถบและวงแหวนค่อย ๆ เติม */
export function useGrown() {
  const [g, setG] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setG(true)); return () => cancelAnimationFrame(r); }, []);
  return g;
}

const RING_COLORS: Record<Glow, [string, string]> = {
  green: ['#10b981', '#34d399'], purple: ['#7c3aed', '#a78bfa'], cyan: ['#0ea5e9', '#38bdf8'], pink: ['#f43f5e', '#fb7185'], yellow: ['#f59e0b', '#fbbf24'],
};
export function Ring({ pct, size = 120, stroke = 11, color = 'green', children }: { pct: number; size?: number; stroke?: number; color?: Glow; children?: ReactNode }) {
  const grown = useGrown();
  const id = useRef('rg' + Math.random().toString(36).slice(2, 8)).current;
  const r = 50 - stroke / 2 - 1, c = 2 * Math.PI * r, p = Math.min(100, Math.max(0, pct));
  const [a, b] = RING_COLORS[color];
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity={0.08} strokeWidth={stroke} />
        <circle cx="50" cy="50" r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={grown ? c * (1 - p / 100) : c}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center leading-tight">{children}</div>
    </div>
  );
}

export function PageHeader({ title, back, right, add }: { title: string; back?: boolean; right?: ReactNode; add?: { label: string; onClick: () => void } }) {
  const nav = useNavigate();
  return (
    <header className="mb-4 flex min-h-11 items-center gap-2 pt-2">
      {back && (
        <button onClick={() => nav(-1)} className="press grid h-10 w-10 flex-none place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="ย้อนกลับ"><ChevronLeft size={22} /></button>
      )}
      <h1 className="min-w-0 flex-1 truncate font-round text-[22px] font-semibold leading-tight">{title}</h1>
      {right}
      {add && <AddButton {...add} />}
    </header>
  );
}

/** ปุ่มเพิ่มรายการ อยู่ในหัวหน้า ไม่ลอยทับเนื้อหา */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="btn-primary press flex h-10 flex-none items-center gap-1.5 rounded-full pl-3 pr-4 text-sm font-semibold text-white" aria-label={label}>
      <span className="text-xl leading-none">+</span><span className="max-[360px]:hidden">{label}</span>
    </button>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="mb-4 grid gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={clsx('h-10 rounded-xl text-sm font-semibold transition', value === o.value ? 'bg-white text-brand-700 shadow-sm dark:bg-ink-700 dark:text-brand-300' : 'text-neutral-500')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
  useSwipe(onPrev, onNext);
  return (
    <div className="mb-4 flex items-center justify-between rounded-2xl bg-black/5 p-1 dark:bg-white/5">
      <button onClick={onPrev} className="grid h-10 w-10 place-items-center rounded-xl" aria-label="ก่อนหน้า"><ChevronLeft size={20} /></button>
      <span className="text-sm font-semibold">{label}</span>
      <button onClick={onNext} className="grid h-10 w-10 place-items-center rounded-xl" aria-label="ถัดไป"><ChevronRight size={20} /></button>
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  return children ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">{children}</p> : null;
}

/** ปุ่มเพิ่มท้ายรายการ (ไม่ลอย จึงไม่บังข้อความหรือตัวเลข) */
export function Fab({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="press mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-brand-500/40 font-semibold text-brand-700 dark:text-brand-300">
      <span className="text-xl leading-none">+</span>{label}
    </button>
  );
}

/** เงาเมื่อแตะกราฟ ให้จางและเข้ากับธีม (ค่าเริ่มต้นของ Recharts เป็นสีเทาทึบ) */
export const CURSOR = { fill: 'rgba(127,127,127,0.12)', stroke: 'rgba(127,127,127,0.35)' };

export function ChartEmpty({ text = 'ยังไม่มีข้อมูลในช่วงนี้' }: { text?: string }) {
  return <div className="grid h-full place-items-center rounded-2xl border border-dashed border-black/10 text-sm text-neutral-500 dark:border-white/10">{text}</div>;
}
