import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Mascot } from './Mascot';
import { SPLASH_STEPS, useSplash } from '../context/SplashContext';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const COINS = [
  { l: '18%', d: '0s', s: 16 }, { l: '78%', d: '1.1s', s: 13 }, { l: '30%', d: '2.3s', s: 11 },
  { l: '66%', d: '3.2s', s: 15 }, { l: '48%', d: '1.8s', s: 10 },
];
const SPARKS = [
  { t: '18%', l: '14%', d: '0s' }, { t: '30%', l: '86%', d: '.7s' }, { t: '62%', l: '10%', d: '1.3s' },
  { t: '70%', l: '88%', d: '.4s' }, { t: '10%', l: '58%', d: '1.8s' }, { t: '48%', l: '94%', d: '1.1s' },
];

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
    <div className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-6 text-white transition-opacity duration-500 ${leaving ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{ background: 'radial-gradient(120% 80% at 50% 38%, #065f46 0%, #064e3b 35%, #022c22 75%)' }} role="status" aria-live="polite" aria-label="กำลังเปิด MY FINANCE">
      {/* ประกายเล็ก ๆ */}
      {SPARKS.map((p, i) => <span key={i} className="absolute h-1.5 w-1.5 animate-twinkle rounded-full bg-emerald-200" style={{ top: p.t, left: p.l, animationDelay: p.d }} />)}

      <div className="relative grid h-64 w-64 place-items-center">
        {/* วงแหวนพลังงาน */}
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-spin-slow" aria-hidden="true">
          <defs><linearGradient id="sp-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6ee7b7" /><stop offset=".6" stopColor="#10b981" stopOpacity=".6" /><stop offset="1" stopColor="#10b981" stopOpacity="0" /></linearGradient></defs>
          <circle cx="100" cy="100" r="92" fill="none" stroke="url(#sp-ring)" strokeWidth="3" strokeLinecap="round" strokeDasharray="300 280" />
        </svg>
        <svg viewBox="0 0 200 200" className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] animate-spin-rev opacity-60" aria-hidden="true">
          <circle cx="100" cy="100" r="92" fill="none" stroke="#a7f3d0" strokeWidth="1.5" strokeDasharray="4 14" strokeLinecap="round" />
        </svg>
        {/* เหรียญลอยขึ้น */}
        {COINS.map((c, i) => (
          <span key={i} className="absolute bottom-10 grid animate-floatup place-items-center rounded-full border border-amber-600/60 bg-amber-300 text-[8px] font-black text-amber-700"
            style={{ left: c.l, width: c.s, height: c.s, animationDelay: c.d }}>฿</span>
        ))}
        {/* แสงใต้ตัวละคร */}
        <span className="absolute bottom-8 h-6 w-36 animate-glowpulse rounded-full bg-emerald-300/50 blur-xl" />
        <Mascot mood={sp.ready ? 'cheer' : sp.error ? 'worried' : 'happy'} size={150} className="relative" />
        {sp.ready && !reduced() && <span className="pointer-events-none absolute inset-0 animate-flash rounded-full bg-emerald-100 blur-2xl" />}
      </div>

      <h1 className="mt-2 font-round text-[34px] font-semibold tracking-wide">MY FINANCE</h1>
      <p className="mt-1 text-xs font-semibold tracking-[.35em] text-emerald-200/90">MANAGE • PLAN • GROW</p>

      <div className="mt-10 w-full max-w-[280px]">
        {sp.error ? (
          <div className="text-center">
            <p className="text-sm text-rose-200">{sp.error}</p>
            {sp.retry && <button onClick={sp.retry} className="chunky mt-4 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 font-semibold text-brand-800"><RefreshCw size={18} />ลองใหม่</button>}
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-emerald-100/90">{SPLASH_STEPS[sp.step]}</span>
              <span className="font-game font-bold tabular-nums text-emerald-200">{sp.pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={sp.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-200 transition-[width] duration-500 ease-out" style={{ width: `${sp.pct}%` }} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
