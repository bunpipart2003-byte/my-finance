import { useEffect, useRef } from 'react';
import { Trophy } from 'lucide-react';

export interface CelebrateInfo { title: string; text?: string; xp?: number; kind?: 'big' | 'coin' }

const COLORS = ['#2bff88', '#b26bff', '#2de2ff', '#ff4fd8', '#ffd23f'];
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** หน้าฉลอง: อนุภาคพลุและเหรียญ วาดบน canvas เดียว จำนวนจำกัดเพื่อไม่ให้แอปช้า */
export function Celebrate({ info, onDone }: { info: CelebrateInfo; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const big = info.kind !== 'coin';
  useEffect(() => {
    const t = setTimeout(onDone, big ? 3200 : 1800);
    return () => clearTimeout(t);
  }, [onDone, big]);
  useEffect(() => {
    const c = ref.current;
    if (!c || reduced()) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr);
    const ctx = c.getContext('2d')!;
    const n = big ? 140 : 26;
    const ps = Array.from({ length: n }, (_, i) => {
      const coin = !big || i % 5 === 0;
      const a = big ? Math.random() * Math.PI * 2 : -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const sp = (big ? 6 + Math.random() * 9 : 7 + Math.random() * 6) * dpr;
      return { x: W / 2, y: big ? H * 0.42 : H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 4 * dpr : 0), r: (coin ? 7 : 3 + Math.random() * 3) * dpr, coin, c: COLORS[i % COLORS.length], spin: Math.random() * 6, life: 1 };
    });
    let raf = 0, last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(2, (t - last) / 16.7); last = t;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (const p of ps) {
        if (p.life <= 0) continue;
        alive++;
        p.vy += 0.32 * dpr * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += 0.2 * dt; p.life -= (big ? 0.008 : 0.016) * dt;
        ctx.globalAlpha = Math.max(0, p.life);
        if (p.coin) {
          const w = Math.abs(Math.cos(p.spin)) * p.r;
          ctx.fillStyle = '#ffd23f'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12 * dpr;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(1, w), p.r, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 10 * dpr;
          ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r * 1.6);
        }
      }
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [big]);

  return (
    <div className={`fixed inset-0 z-[70] flex items-center justify-center ${big ? 'bg-black/70 backdrop-blur-sm' : 'pointer-events-none'}`} onClick={big ? onDone : undefined} role="alert">
      <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
      {big ? (
        <div className="relative mx-6 flex max-w-sm animate-pop flex-col items-center gap-3 rounded-[32px] bg-ink-850 px-8 py-8 text-center text-white shadow-[0_0_60px_-10px_rgba(43,255,136,.8)] ring-1 ring-brand-400/40">
          <div className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-neon-yellow to-neon-pink text-ink-950 shadow-[0_0_40px_rgba(255,210,63,.7)]"><Trophy size={40} /></div>
          <h2 className="font-game text-2xl font-extrabold text-brand-300 [text-shadow:0_0_18px_rgba(43,255,136,.7)]">{info.title}</h2>
          {info.text && <p className="text-neutral-300">{info.text}</p>}
          {info.xp ? <p className="rounded-full bg-neon-yellow/15 px-4 py-1 font-game text-lg font-bold text-neon-yellow">+{info.xp} XP</p> : null}
          <p className="text-xs text-neutral-500">แตะเพื่อปิด</p>
        </div>
      ) : (
        <div className="absolute bottom-40 animate-pop rounded-full bg-ink-850/95 px-5 py-2.5 text-center text-white shadow-[0_0_30px_-4px_rgba(255,210,63,.8)] ring-1 ring-neon-yellow/50">
          <span className="font-semibold">{info.title}</span>{info.xp ? <span className="ml-2 font-game font-bold text-neon-yellow">+{info.xp} XP</span> : null}
        </div>
      )}
    </div>
  );
}
