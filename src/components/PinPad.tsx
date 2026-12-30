import { Delete } from 'lucide-react';
import { clsx } from '../lib/format';
import { PIN_LENGTH } from '../lib/pin';

/** จุดแสดงจำนวนหลักที่กดแล้ว */
export function PinDots({ len, shake, tone = 'light' }: { len: number; shake?: boolean; tone?: 'light' | 'dark' | 'glass' }) {
  if (tone === 'glass') return (
    <div className={clsx('flex justify-center gap-4', shake && 'animate-shake')} aria-label={`ใส่แล้ว ${len} จาก ${PIN_LENGTH} หลัก`} role="status">
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <span key={i} className={clsx('h-3.5 w-3.5 rounded-full border transition-all duration-200',
          i < len ? 'scale-110 border-transparent bg-white shadow-[0_0_12px_2px_rgb(var(--b-300)/.8)]' : 'border-white/50 bg-transparent')} />
      ))}
    </div>
  );
  return (
    <div className={clsx('flex justify-center gap-3.5', shake && 'animate-shake')} aria-label={`ใส่แล้ว ${len} จาก ${PIN_LENGTH} หลัก`} role="status">
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <span key={i} className={clsx('h-4 w-4 rounded-full transition-all duration-150',
          i < len ? (tone === 'dark' ? 'scale-110 bg-white' : 'scale-110 bg-brand-500') : (tone === 'dark' ? 'bg-white/25' : 'bg-black/10 dark:bg-white/15'))} />
      ))}
    </div>
  );
}

/** แป้นตัวเลขขนาดใหญ่ ช่องซ้ายล่างใส่ปุ่มพิเศษได้ (เช่น สแกนนิ้ว) */
export function PinPad({ onDigit, onDelete, extra, disabled, variant }: { onDigit: (d: string) => void; onDelete: () => void; extra?: React.ReactNode; disabled?: boolean; variant?: 'glass' }) {
  if (variant === 'glass') {
    // แป้นแบบแอปธนาคาร: ปุ่มวงกลมโปร่งแสง ตัวเลขบาง กดแล้วสว่างวาบ
    const g = 'mx-auto grid h-[74px] w-[74px] place-items-center rounded-full text-[30px] font-light transition duration-150 active:scale-90 active:bg-white/30 disabled:opacity-40';
    return (
      <div className="mx-auto grid w-full max-w-[300px] grid-cols-3 gap-x-6 gap-y-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" disabled={disabled} onClick={() => onDigit(d)} className={clsx(g, 'border border-white/15 bg-white/[.08] text-white backdrop-blur-md')}>{d}</button>
        ))}
        <div className="grid place-items-center">{extra}</div>
        <button type="button" disabled={disabled} onClick={() => onDigit('0')} className={clsx(g, 'border border-white/15 bg-white/[.08] text-white backdrop-blur-md')}>0</button>
        <button type="button" onClick={onDelete} className={clsx(g, 'text-white/80')} aria-label="ลบ"><Delete size={26} strokeWidth={1.6} /></button>
      </div>
    );
  }
  const key = 'grid h-[68px] place-items-center rounded-[22px] text-[28px] font-semibold transition active:scale-95 disabled:opacity-40';
  return (
    <div className="mx-auto grid w-full max-w-[320px] grid-cols-3 gap-3">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" disabled={disabled} onClick={() => onDigit(d)} className={clsx(key, 'chunky bg-white font-game text-neutral-800 dark:bg-ink-700 dark:text-white')}>{d}</button>
      ))}
      <div className="grid place-items-center">{extra}</div>
      <button type="button" disabled={disabled} onClick={() => onDigit('0')} className={clsx(key, 'chunky bg-white font-game text-neutral-800 dark:bg-ink-700 dark:text-white')}>0</button>
      <button type="button" onClick={onDelete} className={clsx(key, 'text-neutral-500')} aria-label="ลบ"><Delete size={26} /></button>
    </div>
  );
}
