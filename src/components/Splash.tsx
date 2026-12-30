import { useEffect, useState } from 'react';
import { CalendarDays, ChartNoAxesCombined, Coins, PiggyBank, RefreshCw } from 'lucide-react';
import { Mascot } from './Mascot';
import { SPLASH_STEPS, useSplash } from '../context/SplashContext';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const TILES = [
  { Icon: ChartNoAxesCombined, cls: 'left-[2%] top-[14%]', d: '0s', c: 'text-emerald-300' },
  { Icon: CalendarDays, cls: 'left-[4%] top-[52%]', d: '.8s', c: 'text-emerald-300' },
  { Icon: Coins, cls: 'right-[2%] top-[18%]', d: '.4s', c: 'text-amber-300' },
  { Icon: PiggyBank, cls: 'right-[4%] top-[55%]', d: '1.2s', c: 'text-emerald-300' },
];
const SPARKS = [{ t: '12%', l: '30%', d: '0s' }, { t: '58%', l: '22%', d: '.9s' }, { t: '64%', l: '74%', d: '.4s' }, { t: '8%', l: '70%', d: '1.5s' }];
const COINS = [{ l: '30%', d: '0s', s: 14 }, { l: '68%', d: '1.4s', s: 12 }, { l: '50%', d: '2.6s', s: 10 }];

/** โลโก้: กระเป๋าสตางค์สีเขียว มีต้นอ่อนและกราฟแท่ง */
function Logo() {
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden="true">
      <defs><linearGradient id="lg-w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--b-300))" /><stop offset="1" stopColor="rgb(var(--b-500))" /></linearGradient></defs>
      <path d="M32 18 C32 13 31 10 32 7" stroke="rgb(var(--b-300))" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M31 10 C25 3 16 3 13 7 C18 13 27 14 31 10Z" fill="rgb(var(--b-200))" />
      <path d="M33 9 C38 1 48 0 51 5 C47 12 38 14 33 9Z" fill="rgb(var(--b-300))" />
      <rect x="8" y="17" width="48" height="38" rx="11" fill="url(#lg-w)" />
      <rect x="40" y="29" width="18" height="14" rx="5" fill="rgb(var(--b-600))" />
      <circle cx="47" cy="36" r="2.6" fill="rgb(var(--b-50))" />
      <g fill="rgb(var(--b-900))"><rect x="16" y="38" width="5" height="9" rx="1.5" /><rect x="23" y="34" width="5" height="13" rx="1.5" /><rect x="30" y="30" width="5" height="17" rx="1.5" /></g>
    </svg>
  );
}

/** หน้าเปิดแอป: ตัวเลขและข้อความมาจากการโหลดจริงทุกขั้น */
export function Splash() {
  const sp = useSplash();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!sp.ready) return;
    const a = setTimeout(() => setLeaving(true), reduced() ? 150 : 650); // ให้มาสคอตดีใจและแสงวาบให้เห็นก่อน
    const b = setTimeout(sp.finish, reduced() ? 300 : 1100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [sp.ready, sp.finish]);

  if (sp.finished) return null;
  return (
    <div className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))] text-white transition-opacity duration-500 ${leaving ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{ background: 'radial-gradient(110% 70% at 50% 55%, rgb(var(--b-900)) 0%, rgb(var(--b-950)) 45%, rgb(var(--i-950)) 100%)' }} role="status" aria-live="polite" aria-label="กำลังเปิด MY FINANCE">
      {/* โค้งตกแต่งที่มุม */}
      <span className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full border-[18px] border-emerald-500/10" />
      <span className="pointer-events-none absolute -bottom-28 -right-20 h-72 w-72 rounded-full bg-emerald-500/10" />

      <div className="relative flex flex-col items-center">
        <Logo />
        <h1 className="mt-3 font-game text-[40px] font-black italic leading-none tracking-tight sm:text-5xl">MY <span className="text-emerald-400">FINANCE</span></h1>
        <p className="mt-3 text-[13px] font-semibold tracking-[.32em] text-emerald-100/70">MANAGE • PLAN • GROW</p>
      </div>

      <div className="relative grid w-full max-w-[360px] flex-1 place-items-center">
        {TILES.map(({ Icon, cls, d, c }, i) => (
          <span key={i} className={`absolute ${cls} grid h-16 w-16 animate-bob place-items-center rounded-2xl border border-emerald-300/25 bg-emerald-400/10 backdrop-blur-sm`} style={{ animationDelay: d }}>
            <Icon size={30} className={c} />
          </span>
        ))}
        {SPARKS.map((p, i) => <span key={i} className="absolute animate-twinkle text-amber-200" style={{ top: p.t, left: p.l, animationDelay: p.d }}>✦</span>)}
        <div className="relative grid place-items-center">
          {/* วงโคจรพลังงาน (ด้านหลัง) */}
          <svg viewBox="0 0 300 120" className="absolute left-1/2 top-[52%] w-[300px] -translate-x-1/2 -translate-y-1/2" aria-hidden="true">
            <ellipse cx="150" cy="60" rx="140" ry="40" fill="none" stroke="rgb(var(--b-400))" strokeOpacity=".25" strokeWidth="2" transform="rotate(-12 150 60)" />
            <ellipse cx="150" cy="60" rx="140" ry="40" fill="none" stroke="rgb(var(--b-200))" strokeWidth="3" strokeLinecap="round" strokeDasharray="120 640" className="animate-orbit" transform="rotate(-12 150 60)" />
          </svg>
          {/* แท่นเรืองแสง */}
          <svg viewBox="0 0 220 60" className="absolute -bottom-6 left-1/2 w-[220px] -translate-x-1/2" aria-hidden="true">
            <ellipse cx="110" cy="30" rx="100" ry="22" fill="rgb(var(--b-900))" stroke="rgb(var(--b-400))" strokeWidth="2.5" />
            <ellipse cx="110" cy="26" rx="70" ry="13" fill="none" stroke="rgb(var(--b-200))" strokeOpacity=".6" strokeWidth="1.5" />
          </svg>
          <span className="absolute -bottom-4 left-1/2 h-8 w-44 -translate-x-1/2 animate-glowpulse rounded-full bg-emerald-300/40 blur-xl" />
          {COINS.map((c, i) => (
            <span key={i} className="absolute bottom-6 grid animate-floatup place-items-center rounded-full border border-amber-600/60 bg-amber-300 text-[8px] font-black text-amber-700" style={{ left: c.l, width: c.s, height: c.s, animationDelay: c.d }}>฿</span>
          ))}
          <Mascot mood={sp.ready ? 'cheer' : sp.error ? 'worried' : 'happy'} size={170} className="relative" />
          {sp.ready && !reduced() && <span className="pointer-events-none absolute inset-0 animate-flash rounded-full bg-emerald-100 blur-2xl" />}
        </div>
      </div>

      <div className="relative w-full max-w-[300px]">
        {sp.error ? (
          <div className="text-center">
            <p className="text-sm text-rose-200">{sp.error}</p>
            {sp.retry && <button onClick={sp.retry} className="chunky mt-4 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 font-semibold text-brand-800"><RefreshCw size={18} />ลองใหม่</button>}
          </div>
        ) : (
          <div className="text-center">
            <p className="mb-3 text-lg font-medium">{SPLASH_STEPS[sp.step]}</p>
            <div className="h-3 overflow-hidden rounded-full border border-emerald-300/30 bg-white/5" role="progressbar" aria-valuenow={sp.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-[width] duration-500 ease-out" style={{ width: `${sp.pct}%` }} />
            </div>
            <p className="mt-2 font-game text-base font-bold tabular-nums">{sp.pct}%</p>
          </div>
        )}
      </div>
    </div>
  );
}
