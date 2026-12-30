import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { clsx, money } from '../lib/format';
import { useData } from '../context/DataContext';

export type Glow = 'green' | 'purple' | 'cyan' | 'pink' | 'yellow';
export function Card({ className, children, onClick, glow = 'green' }: { className?: string; children: ReactNode; onClick?: () => void; glow?: Glow }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C onClick={onClick} className={clsx('neon block w-full p-4 text-left animate-rise', `glow-${glow}`, onClick && 'press', className)}>
      {children}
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
        'press',
        variant === 'primary' && 'bg-brand-600 text-white dark:bg-brand-400 dark:text-ink-950 dark:shadow-[0_0_24px_-4px_rgba(43,255,136,.7)]',
        variant === 'soft' && 'bg-brand-50 text-brand-700 dark:bg-brand-400/10 dark:text-brand-300 dark:ring-1 dark:ring-brand-400/30',
        variant === 'ghost' && 'bg-black/5 text-neutral-800 dark:bg-white/[.07] dark:text-white dark:ring-1 dark:ring-white/10',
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

/** ปุ่มลบที่ต้องแตะสองครั้ง ป้องกันการลบโดยไม่ตั้งใจ */
export function ConfirmButton({ onConfirm, children, className }: { onConfirm: () => Promise<void> | void; children: ReactNode; className?: string }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button type="button" variant="danger" loading={busy} className={className} onClick={async () => {
      if (!armed) return setArmed(true);
      setBusy(true);
      try { await onConfirm(); } finally { setBusy(false); setArmed(false); }
    }}>
      {armed ? 'แตะอีกครั้งเพื่อยืนยัน' : children}
    </Button>
  );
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

const inputCls = 'h-12 w-full rounded-2xl border border-black/10 bg-neutral-50 px-4 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-ink-700';
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(inputCls, className)} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={clsx(inputCls, className)}>{children}</select>;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={clsx(inputCls, 'h-20 py-3', className)} />;
export const MoneyInput = (p: InputHTMLAttributes<HTMLInputElement>) => <Input inputMode="decimal" autoComplete="off" placeholder="0.00" {...p} className="h-14 text-2xl font-bold" />;

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] dark:bg-ink-850 dark:shadow-[0_-10px_40px_-10px_rgba(43,255,136,.35)] dark:ring-1 dark:ring-brand-400/20 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="ปิด"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Spinner({ label = 'กำลังโหลด…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-neutral-500"><Loader2 className="animate-spin" size={20} />{label}</div>;
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-neutral-500">
      {icon && <div className="mb-1 text-neutral-400">{icon}</div>}
      <p className="font-semibold text-neutral-700 dark:text-neutral-200">{title}</p>
      {text && <p className="text-sm">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Progress({ value, tone = 'brand' }: { value: number; tone?: 'brand' | 'warn' | 'over' }) {
  const grown = useGrown();
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={clsx('h-full rounded-full transition-[width] duration-1000 ease-out', tone === 'brand' && 'bg-gradient-to-r from-brand-500 to-neon-cyan dark:shadow-[0_0_12px_rgba(43,255,136,.7)]', tone === 'warn' && 'bg-amber-400', tone === 'over' && 'bg-red-500')} style={{ width: `${grown ? Math.min(100, Math.max(0, value)) : 0}%` }} />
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
  green: ['#2bff88', '#2de2ff'], purple: ['#b26bff', '#ff4fd8'], cyan: ['#2de2ff', '#2bff88'], pink: ['#ff4fd8', '#ffd23f'], yellow: ['#ffd23f', '#2bff88'],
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
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity={0.1} strokeWidth={stroke} />
        <circle cx="50" cy="50" r={r} fill="none" stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={grown ? c * (1 - p / 100) : c}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)', filter: `drop-shadow(0 0 6px ${a})` }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center leading-tight">{children}</div>
    </div>
  );
}

export function PageHeader({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="mb-4 flex items-center gap-2 pt-2">
      {back && (
        <button onClick={() => nav(-1)} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="ย้อนกลับ"><ChevronLeft size={22} /></button>
      )}
      <h1 className="flex-1 text-2xl font-bold tracking-wide">{title}</h1>
      {right}
    </header>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="mb-4 grid gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={clsx('h-10 rounded-xl text-sm font-semibold transition', value === o.value ? 'bg-white text-neutral-900 shadow dark:bg-brand-400 dark:text-ink-950 dark:shadow-[0_0_16px_-2px_rgba(43,255,136,.6)]' : 'text-neutral-500')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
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

export function Fab({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="press fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white shadow-lg dark:bg-brand-400 dark:text-ink-950 dark:shadow-[0_0_28px_-2px_rgba(43,255,136,.75)] md:right-[calc(50%-20rem)]">
      <span className="text-2xl leading-none">+</span>{label}
    </button>
  );
}

/** เงาเมื่อแตะกราฟ ให้จางและเข้ากับธีม (ค่าเริ่มต้นของ Recharts เป็นสีเทาทึบ) */
export const CURSOR = { fill: 'rgba(127,127,127,0.12)', stroke: 'rgba(127,127,127,0.35)' };

export function ChartEmpty({ text = 'ยังไม่มีข้อมูลในช่วงนี้' }: { text?: string }) {
  return <div className="grid h-full place-items-center rounded-2xl border border-dashed border-black/10 text-sm text-neutral-500 dark:border-white/10">{text}</div>;
}
