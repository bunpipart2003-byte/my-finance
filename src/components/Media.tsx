import { useEffect, useRef, type ReactNode } from 'react';
import { clsx } from '../lib/format';
import { objPos, type Prefs } from '../lib/media';
import { useMedia, type Item } from '../context/MediaContext';

/** ภาพโปร่งใส 1 จุด ใช้แทนภาพปกวิดีโอ เพื่อไม่ให้มือถือแสดงไอคอนปุ่มเล่นสีเทา */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** แสดงรูปหรือวิดีโอตามค่าที่ตั้ง: ไม่ยืดภาพ (เต็มกรอบหรือทั้งภาพ) วิดีโอปิดเสียง วนซ้ำ หยุดเมื่อประหยัดแบต */
export function MediaView({ item, prefs, saver, className, style }: { item: Item; prefs: Prefs; saver: boolean; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    if (saver) { v.pause(); return; }
    let done = false, visible = true;
    const go = () => { if (done || !visible) return; void v.play().then(() => { done = true; }).catch(() => {}); };
    // วิดีโอที่เลื่อนพ้นจอจะหยุดไว้ก่อน ลดงานของเครื่อง ช่วยให้เลื่อนลื่น
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { done = false; go(); } else v.pause(); }) : null;
    io?.observe(v);
    go();
    // บางเครื่องยังไม่ยอมเล่นจนกว่าวิดีโอโหลดเสร็จหรือมีการแตะจอครั้งแรก
    v.addEventListener('canplay', go);
    document.addEventListener('pointerdown', go, { once: true });
    return () => { io?.disconnect(); v.removeEventListener('canplay', go); document.removeEventListener('pointerdown', go); };
  }, [saver, item.url]);
  // วิดีโอที่หยุดอยู่ (รูปย่อหรือโหมดประหยัดแบต) ให้แสดงภาพเฟรมแรกแทนไอคอนเล่น
  const firstFrame = (e: React.SyntheticEvent<HTMLVideoElement>) => { const v = e.currentTarget; if (v.paused && v.currentTime === 0) { try { v.currentTime = Math.min(0.1, (v.duration || 1) / 2); } catch { /* ignore */ } } };
  const z = (prefs.zoom / 100) * (prefs.blur && prefs.fit === 'cover' ? 1.06 : 1);
  const mask = prefs.fade ? `linear-gradient(to bottom, #000 ${100 - prefs.fade}%, transparent)` : undefined;
  const st: React.CSSProperties = { opacity: prefs.opacity / 100, objectFit: prefs.fit, objectPosition: objPos(prefs), filter: prefs.blur ? `blur(${prefs.blur}px)` : undefined,
    transform: z !== 1 ? `scale(${z})` : undefined, transformOrigin: objPos(prefs), maskImage: mask, WebkitMaskImage: mask, ...style };
  const cls = clsx('h-full w-full select-none', className);
  return item.kind === 'video'
    ? <video key={item.url} ref={ref} src={item.url} muted loop playsInline autoPlay={!saver} preload="auto" disablePictureInPicture poster={BLANK} onLoadedData={firstFrame} className={cls} style={st} />
    : <img src={item.url} alt="" draggable={false} className={cls} style={st} />;
}

/** ชั้นพื้นหลัง: อยู่ล่างสุด กดผ่านได้ มีสีธีมทับให้ตัวหนังสือและตัวเลขอ่านง่าย */
export function MediaLayer({ slot, tone = 'page', className, item: it, prefs: pr, under }: { slot: string; tone?: 'page' | 'dark' | 'card' | 'none'; className?: string; item?: Item; prefs?: Prefs; under?: boolean }) {
  const m = useMedia();
  const item = it ?? m.active(slot); const prefs = pr ?? m.prefOf(slot);
  if (!item || !prefs || (!it && !prefs.on)) return null;
  return (
    <div className={clsx('pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]', under ? '-z-10' : 'z-0', className)} aria-hidden="true">
      <MediaView item={item} prefs={prefs} saver={m.saver} />
      {tone !== 'none' && prefs.tint > 0 && <div className={clsx('absolute inset-0', tone === 'page' ? 'bg-cream-50 dark:bg-ink-950' : tone === 'card' ? 'bg-white dark:bg-ink-850' : 'bg-brand-950')} style={{ opacity: prefs.tint / 100 }} />}
    </div>
  );
}

/** ช่องภาพในหน้า (หน้าว่าง ป๊อปอัปฉลอง): ถ้ายังไม่ได้ตั้ง แสดงของเดิม */
export function MediaFigure({ slot, fallback, className }: { slot: string; fallback: ReactNode; className?: string }) {
  const m = useMedia();
  const item = m.active(slot);
  if (!item) return <>{fallback}</>;
  return <span className={clsx('relative block overflow-hidden rounded-2xl', className)} aria-hidden="true"><MediaView item={item} prefs={m.prefOf(slot)} saver={m.saver} /></span>;
}

/** กรอบการ์ด: ใส่ไว้เป็นลูกตัวแรกของการ์ดที่มี relative isolate overflow-hidden สื่ออยู่หลังเนื้อหาเสมอ มีชั้นสีทับให้ตัวเลขอ่านง่าย */
export function CardMedia({ slots }: { slots: string[] }) {
  const m = useMedia();
  const id = m.pick(...slots);
  return id ? <MediaLayer slot={id} tone="card" under /> : null;
}
export function useCardMedia(slots?: string | string[]) {
  const m = useMedia();
  const list = slots == null ? [] : Array.isArray(slots) ? slots : [slots];
  const id = list.length ? m.pick(...list) : undefined;
  return { on: !!id, cls: id ? 'relative isolate overflow-hidden' : '', layer: id ? <MediaLayer slot={id} tone="card" under /> : null };
}
