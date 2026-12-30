import { useEffect, useRef, type ReactNode } from 'react';
import { clsx } from '../lib/format';
import { objPos, type Prefs } from '../lib/media';
import { useMedia, type Item } from '../context/MediaContext';

/** แสดงรูปหรือวิดีโอตามค่าที่ตั้ง: ไม่ยืดภาพ (เต็มกรอบหรือทั้งภาพ) วิดีโอปิดเสียง วนซ้ำ หยุดเมื่อประหยัดแบต */
export function MediaView({ item, prefs, saver, className, style }: { item: Item; prefs: Prefs; saver: boolean; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = ref.current; if (!v) return; if (saver) v.pause(); else void v.play().catch(() => {}); }, [saver, item.url]);
  const st: React.CSSProperties = { opacity: prefs.opacity / 100, objectFit: prefs.fit, objectPosition: objPos(prefs.pos), filter: prefs.blur ? `blur(${prefs.blur}px)` : undefined, transform: prefs.blur && prefs.fit === 'cover' ? 'scale(1.06)' : undefined, ...style };
  const cls = clsx('h-full w-full select-none', className);
  return item.kind === 'video'
    ? <video ref={ref} src={item.url} muted loop playsInline autoPlay={!saver} preload="auto" disablePictureInPicture className={cls} style={st} />
    : <img src={item.url} alt="" draggable={false} className={cls} style={st} />;
}

/** ชั้นพื้นหลัง: อยู่ล่างสุด กดผ่านได้ มีสีธีมทับให้ตัวหนังสือและตัวเลขอ่านง่าย */
export function MediaLayer({ slot, tone = 'page', className, item: it, prefs: pr }: { slot: string; tone?: 'page' | 'dark' | 'none'; className?: string; item?: Item; prefs?: Prefs }) {
  const m = useMedia();
  const item = it ?? m.active(slot); const prefs = pr ?? m.prefs[slot];
  if (!item || !prefs || (!it && !prefs.on)) return null;
  return (
    <div className={clsx('pointer-events-none absolute inset-0 z-0 overflow-hidden', className)} aria-hidden="true">
      <MediaView item={item} prefs={prefs} saver={m.saver} />
      {tone !== 'none' && prefs.tint > 0 && <div className={clsx('absolute inset-0', tone === 'page' ? 'bg-cream-50 dark:bg-ink-950' : 'bg-brand-950')} style={{ opacity: prefs.tint / 100 }} />}
    </div>
  );
}

/** ช่องภาพในหน้า (หน้าว่าง ป๊อปอัปฉลอง): ถ้ายังไม่ได้ตั้ง แสดงของเดิม */
export function MediaFigure({ slot, fallback, className }: { slot: string; fallback: ReactNode; className?: string }) {
  const m = useMedia();
  const item = m.active(slot);
  if (!item) return <>{fallback}</>;
  return <span className={clsx('relative block overflow-hidden rounded-2xl', className)} aria-hidden="true"><MediaView item={item} prefs={m.prefs[slot]} saver={m.saver} /></span>;
}
