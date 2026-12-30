import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { clsx, money } from '../lib/format';
import { useData } from '../context/DataContext';

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C onClick={onClick} className={clsx('block w-full rounded-3xl bg-white p-4 text-left shadow-sm ring-1 ring-black/5 dark:bg-ink-800 dark:shadow-none dark:ring-white/5', onClick && 'transition active:scale-[.98]', className)}>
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
        variant === 'primary' && 'bg-brand-600 text-white hover:bg-brand-500',
        variant === 'soft' && 'bg-brand-50 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300',
        variant === 'ghost' && 'bg-black/5 text-neutral-800 dark:bg-white/10 dark:text-white',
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
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] dark:bg-ink-850 sm:rounded-3xl">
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
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={clsx('h-full rounded-full transition-all', tone === 'brand' && 'bg-brand-500', tone === 'warn' && 'bg-amber-500', tone === 'over' && 'bg-red-500')} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/** แสดงจำนวนเงิน และซ่อนเมื่อเปิดโหมดซ่อนยอดเงิน */
export function Money({ value, sign, className }: { value: number; sign?: boolean; className?: string }) {
  const { data } = useData();
  return <span className={clsx('tabular-nums', className)}>{money(value, { sign, hide: data.profile?.hide_amounts })}</span>;
}

export function PageHeader({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="mb-4 flex items-center gap-2 pt-2">
      {back && (
        <button onClick={() => nav(-1)} className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10" aria-label="ย้อนกลับ"><ChevronLeft size={22} /></button>
      )}
      <h1 className="flex-1 text-2xl font-bold">{title}</h1>
      {right}
    </header>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="mb-4 grid gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={clsx('h-10 rounded-xl text-sm font-semibold transition', value === o.value ? 'bg-white text-neutral-900 shadow dark:bg-brand-700 dark:text-white' : 'text-neutral-500')}>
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
    <button onClick={onClick} className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white shadow-lg shadow-brand-900/40 md:right-[calc(50%-20rem)]">
      <span className="text-2xl leading-none">+</span>{label}
    </button>
  );
}

/** เงาเมื่อแตะกราฟ ให้จางและเข้ากับธีม (ค่าเริ่มต้นของ Recharts เป็นสีเทาทึบ) */
export const CURSOR = { fill: 'rgba(127,127,127,0.12)', stroke: 'rgba(127,127,127,0.35)' };

export function ChartEmpty({ text = 'ยังไม่มีข้อมูลในช่วงนี้' }: { text?: string }) {
  return <div className="grid h-full place-items-center rounded-2xl border border-dashed border-black/10 text-sm text-neutral-500 dark:border-white/10">{text}</div>;
}
