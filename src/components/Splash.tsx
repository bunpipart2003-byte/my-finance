import { MediaView } from './Media';
import { useMedia } from '../context/MediaContext';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Mascot } from './Mascot';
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

/** หน้าเปิดแอป: ตัวเลขและข้อความมาจากการโหลดจริงทุกขั้น
 *  พื้นหลังใช้รูปหรือวิดีโอที่เลือกไว้ (ช่องหน้าโหลด) ซูมช้า ๆ ถ้าไม่ได้เลือก ใช้แสงสีธีมเคลื่อนไหว
 *  แสดงอย่างน้อยราว 1.8 วินาทีให้เห็นภาพเปิดครบ แล้วซูมผ่านเข้าแอป */
const MIN_SHOW = 1800;
const WORD = 'MY FINANCE'.split('');

export function Splash() {
  const sp = useSplash();
  const m = useMedia();
  const [leaving, setLeaving] = useState(false);
  const t0 = useRef(Date.now());
  const media = m.active('splash');
  const prefs = m.prefOf('splash');

  useEffect(() => {
    if (!sp.ready || !m.loaded) return;
    const rest = reduced() ? 150 : Math.max(650, MIN_SHOW - (Date.now() - t0.current));
    const a = setTimeout(() => setLeaving(true), rest);
    const b = setTimeout(sp.finish, rest + (reduced() ? 150 : 550));
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [sp.ready, sp.finish, m.loaded]);

  if (sp.finished) return null;
  return (
    <div className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(3.5rem,env(safe-area-inset-top))] text-white transition-[opacity,transform] duration-500 ease-in ${leaving ? 'pointer-events-none scale-110 opacity-0' : 'scale-100 opacity-100'}`}
      style={{ background: 'radial-gradient(120% 80% at 50% 40%, rgb(var(--b-900)) 0%, rgb(var(--b-950)) 50%, rgb(var(--i-950)) 100%)' }} role="status" aria-live="polite" aria-label="กำลังเปิด MY FINANCE">
      {/* พื้นหลัง: สื่อของผู้ใช้ซูมช้า ๆ หรือแสงสีธีมเคลื่อนไหว */}
      {media ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute inset-0 animate-kenburns"><MediaView item={media} prefs={prefs} saver={m.saver} /></div>
          <div className="absolute inset-0 bg-brand-950" style={{ opacity: prefs.tint / 100 }} />
        </div>
      ) : (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <span className="absolute -left-1/4 -top-1/4 h-[70vh] w-[70vh] animate-aurora rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgb(var(--b-400) / .55), transparent 65%)' }} />
          <span className="absolute -bottom-1/4 -right-1/4 h-[75vh] w-[75vh] animate-aurora rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgb(var(--b-200) / .35), transparent 65%)', animationDelay: '-7s' }} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50" aria-hidden="true" />

      {/* โลโก้และชื่อแอป */}
      <div className="relative flex flex-col items-center">
        <span className="relative grid h-24 w-24 animate-intro place-items-center rounded-[30px] border border-white/20 bg-white/10 shadow-[0_20px_60px_-20px_rgb(var(--b-400)/.8)] backdrop-blur-md">
          <span className="absolute -inset-[2px] -z-10 rounded-[32px] animate-spin-slow" style={{ background: 'conic-gradient(from 0deg, transparent, rgb(var(--b-300)), transparent 40%)' }} />
          <Logo />
          <span className="absolute inset-0 overflow-hidden rounded-[30px]"><span className="absolute inset-y-0 left-0 w-1/3 animate-sweep bg-white/25 blur-md" /></span>
        </span>
        <h1 className="mt-6 flex font-game text-[42px] font-black leading-none tracking-tight" aria-label="MY FINANCE">
          {WORD.map((c, i) => <span key={i} className={`inline-block animate-reveal ${i >= 3 ? 'text-brand-300' : ''}`} style={{ animationDelay: `${0.25 + i * 0.05}s` }} aria-hidden="true">{c === ' ' ? '\u00a0' : c}</span>)}
        </h1>
        <p className="mt-3 animate-reveal text-[12px] font-semibold tracking-[.42em] text-white/70" style={{ animationDelay: '.85s' }}>MANAGE · PLAN · GROW</p>
      </div>

      {/* ตัวละคร */}
      <div className="relative grid w-full flex-1 place-items-center">
        <span className="absolute h-56 w-56 animate-breathe rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgb(var(--b-400) / .45), transparent 70%)' }} aria-hidden="true" />
        <div className="relative animate-intro" style={{ animationDelay: '.4s' }}>
          <Mascot mood={sp.ready ? 'cheer' : sp.error ? 'worried' : 'happy'} size={170} spot="splash" />
        </div>
        {sp.ready && !reduced() && <span className="pointer-events-none absolute h-64 w-64 animate-flash rounded-full bg-white/40 blur-3xl" aria-hidden="true" />}
      </div>

      {/* ความคืบหน้าจริง */}
      <div className="relative w-full max-w-[300px]">
        {sp.error ? (
          <div className="text-center">
            <p className="text-sm text-rose-200">{sp.error}</p>
            {sp.retry && <button onClick={sp.retry} className="mt-4 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 font-semibold text-brand-800 active:scale-95"><RefreshCw size={18} />ลองใหม่</button>}
          </div>
        ) : (
          <div className="text-center">
            <p className="mb-3 text-sm font-medium text-white/85">{SPLASH_STEPS[sp.step]}</p>
            <div className="relative h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={sp.pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-200 shadow-[0_0_14px_rgb(var(--b-300))] transition-[width] duration-500 ease-out" style={{ width: `${sp.pct}%` }} />
            </div>
            <p className="mt-2 font-game text-sm font-bold tabular-nums text-white/80">{sp.pct}%</p>
          </div>
        )}
      </div>
    </div>
  );
}
