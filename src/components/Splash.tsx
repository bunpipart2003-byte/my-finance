import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SPLASH_STEPS, useSplash } from '../context/SplashContext';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** โลโก้: กระเป๋าสตางค์ฟ้าน้ำแข็งกับกราฟแท่ง (สีตามธีม) */
function Logo() {
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden="true">
      <defs><linearGradient id="lg-w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--b-300))" /><stop offset="1" stopColor="rgb(var(--b-500))" /></linearGradient></defs>
      <rect x="8" y="14" width="48" height="40" rx="12" fill="url(#lg-w)" />
      <rect x="40" y="28" width="18" height="14" rx="5" fill="rgb(var(--b-700))" />
      <circle cx="47" cy="35" r="2.6" fill="rgb(var(--b-50))" />
      <g fill="rgb(var(--b-900))"><rect x="16" y="36" width="5" height="10" rx="1.5" /><rect x="23" y="31" width="5" height="15" rx="1.5" /><rect x="30" y="26" width="5" height="20" rx="1.5" /></g>
    </svg>
  );
}

/** หน้าเปิดแอป: ฉากที่ออกแบบเอง ไม่มีรูปหรือตัวละคร ใช้สีธีมทั้งหมด
 *  วงแหวนหมุน แท่งกราฟเติบโตเป็นเส้นขอบฟ้า แสงสาดขึ้น และละอองแสงลอย ใช้แค่การขยับและความโปร่งใส (ไม่มีเบลอ) จึงลื่น
 *  ตัวเลขความคืบหน้ามาจากการโหลดจริง แสดงอย่างน้อยราว 1.4 วินาที แล้วจางออกนุ่ม ๆ */
const MIN_SHOW = 1400;
const WORD = 'MY FINANCE'.split('');
const BARS = [38, 62, 48, 84, 58, 100, 72, 90, 54, 76, 44, 66];
const DOTS = Array.from({ length: 14 }, (_, i) => ({ l: `${(i * 37) % 100}%`, d: `${(i * 0.37) % 3.2}s`, s: 2 + (i % 3), t: 3.6 + (i % 4) * 0.6 }));

export function Splash() {
  const sp = useSplash();
  const [leaving, setLeaving] = useState(false);
  const t0 = useRef(Date.now());

  useEffect(() => {
    if (!sp.ready) return;
    const rest = reduced() ? 100 : Math.max(350, MIN_SHOW - (Date.now() - t0.current));
    const a = setTimeout(() => setLeaving(true), rest);
    const b = setTimeout(sp.finish, rest + (reduced() ? 120 : 420));
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [sp.ready, sp.finish]);

  if (sp.finished) return null;
  return (
    <div className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))] text-white transition-opacity duration-[400ms] ease-out ${leaving ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{ background: 'radial-gradient(130% 90% at 50% 38%, rgb(var(--b-800)) 0%, rgb(var(--b-950)) 48%, rgb(var(--i-950)) 100%)', willChange: 'opacity' }} role="status" aria-live="polite" aria-label="กำลังเปิด MY FINANCE">
      {/* แสงสาดจากด้านบน และแสงสีธีมเคลื่อนช้า ๆ */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span className="absolute left-1/2 top-[-20%] h-[90vh] w-[90vh] -translate-x-1/2 animate-aurora rounded-full" style={{ background: 'radial-gradient(circle, rgb(var(--b-400) / .32), transparent 62%)' }} />
        <span className="absolute -bottom-1/4 -left-1/4 h-[70vh] w-[70vh] animate-aurora rounded-full" style={{ background: 'radial-gradient(circle, rgb(var(--b-200) / .18), transparent 62%)', animationDelay: '-7s' }} />
        <svg className="absolute inset-0 h-full w-full opacity-[.07]" aria-hidden="true"><defs><pattern id="sg" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="white" strokeWidth="1" /></pattern></defs><rect width="100%" height="100%" fill="url(#sg)" /></svg>
        {DOTS.map((d, i) => <span key={i} className="absolute bottom-[18%] animate-floatup rounded-full bg-brand-200" style={{ left: d.l, width: d.s, height: d.s, animationDelay: d.d, animationDuration: `${d.t}s` }} />)}
      </div>

      <div className="h-6" />

      {/* วงแหวนพลังงานรอบโลโก้ */}
      <div className="relative grid flex-1 place-items-center">
        <svg viewBox="0 0 320 320" className="absolute h-[320px] w-[320px]" aria-hidden="true">
          <defs>
            <linearGradient id="sr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--b-200))" /><stop offset="1" stopColor="rgb(var(--b-500))" stopOpacity="0" /></linearGradient>
            <radialGradient id="sc"><stop offset="0" stopColor="rgb(var(--b-300))" stopOpacity=".45" /><stop offset="1" stopColor="rgb(var(--b-300))" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="160" cy="160" r="150" fill="url(#sc)" />
          <g className="origin-center animate-spin-slow" style={{ transformBox: 'fill-box' }}><circle cx="160" cy="160" r="128" fill="none" stroke="url(#sr)" strokeWidth="2.5" strokeDasharray="260 544" strokeLinecap="round" /></g>
          <g className="origin-center animate-spin-rev" style={{ transformBox: 'fill-box' }}><circle cx="160" cy="160" r="104" fill="none" stroke="rgb(var(--b-300))" strokeOpacity=".45" strokeWidth="1.5" strokeDasharray="4 10" /></g>
          <circle cx="160" cy="160" r="82" fill="none" stroke="rgb(var(--b-200))" strokeOpacity=".18" strokeWidth="1" />
        </svg>
        <div className="relative flex flex-col items-center">
          <span className="relative grid h-24 w-24 animate-intro place-items-center overflow-hidden rounded-[30px] border border-white/20 bg-white/10 shadow-[0_24px_60px_-18px_rgb(var(--b-400)/.9)]">
            <Logo />
            <span className="absolute inset-y-0 left-0 w-1/3 animate-sweep bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </span>
          <h1 className="mt-6 flex overflow-hidden font-game text-[40px] font-black leading-none tracking-tight" aria-label="MY FINANCE">
            {WORD.map((c, i) => <span key={i} className={`inline-block animate-reveal ${i >= 3 ? 'text-brand-300' : ''}`} style={{ animationDelay: `${0.2 + i * 0.045}s` }} aria-hidden="true">{c === ' ' ? '\u00a0' : c}</span>)}
          </h1>
          <p className="mt-3 animate-reveal text-[11px] font-semibold tracking-[.45em] text-white/65" style={{ animationDelay: '.75s' }}>MANAGE · PLAN · GROW</p>
        </div>
      </div>

      {/* เส้นขอบฟ้ากราฟเติบโต และความคืบหน้าจริง */}
      <div className="relative w-full max-w-[320px]">
        <div className="mb-6 flex h-16 items-end justify-between gap-1.5" aria-hidden="true">
          {BARS.map((h, i) => <span key={i} className="w-full origin-bottom animate-grow rounded-t-md bg-gradient-to-t from-brand-500/10 to-brand-300/70" style={{ height: `${h}%`, animationDelay: `${0.15 + i * 0.05}s` }} />)}
        </div>
        {sp.error ? (
          <div className="text-center">
            <p className="text-sm text-rose-200">{sp.error}</p>
            {sp.retry && <button onClick={sp.retry} className="mt-4 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 font-semibold text-brand-800 active:scale-95"><RefreshCw size={18} />ลองใหม่</button>}
          </div>
        ) : (
          <div className="text-center">
            <div className="relative h-1 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={sp.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-100 shadow-[0_0_12px_rgb(var(--b-300))] transition-[width] duration-500 ease-out" style={{ width: `${sp.pct}%` }} />
            </div>
            <div className="mt-2.5 flex justify-between text-xs text-white/70"><span>{SPLASH_STEPS[sp.step]}</span><span className="font-game font-bold tabular-nums">{sp.pct}%</span></div>
          </div>
        )}
      </div>
    </div>
  );
}
