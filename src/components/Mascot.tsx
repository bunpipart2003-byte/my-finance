import { Sparkles } from 'lucide-react';
import { clsx } from '../lib/format';
import { useCharacter } from '../context/CharacterContext';
import { useMedia } from '../context/MediaContext';
import { MediaView } from './Media';
import { SPOTS } from '../lib/character';

/**
 * ตัวละครประจำแอป: ใช้รูปที่ผู้ใช้เลือกจากเครื่องเอง (ด้านหน้าและด้านข้าง เป็นตัวละครเดียวกัน)
 * แสดงรูปตามสัดส่วนเดิม ไม่ยืด ไม่บีบ ไม่ครอป ลอยตัวเบา ๆ มีแสงสีฟ้าตามธีม
 * ถ้ายังไม่ได้เลือกรูป แสดงวงแสงว่าง ๆ แทน (ไม่มีตัวละครอื่น)
 */
export type Mood = 'happy' | 'cheer' | 'calm' | 'encourage' | 'sleepy' | 'worried';
export type View = 'front' | 'side';

const moodLabel: Record<Mood, string> = { happy: 'ยิ้ม', cheer: 'ดีใจ', calm: 'สบาย ๆ', encourage: 'ให้กำลังใจ', sleepy: 'ง่วง', worried: 'กังวล' };
/** มุมที่ใช้ตามอารมณ์ ถ้าหน้าไม่ได้ระบุ: ดีใจ/ยิ้ม/ให้กำลังใจ = ด้านหน้า, สบาย ๆ/ง่วง/กังวล = ด้านข้าง */
const viewFor = (m: Mood): View => (m === 'calm' || m === 'sleepy' || m === 'worried' ? 'side' : 'front');

export function Mascot({ mood = 'happy', size: size0 = 96, className, still, view, spot = 'other' }: { mood?: Mood; size?: number; className?: string; still?: boolean; wallet?: boolean; view?: View; spot?: string }) {
  const ch = useCharacter();
  const sp = ch.spots[spot] ?? ch.spots.other;
  const def = SPOTS.find((x) => x.id === spot) ?? SPOTS[SPOTS.length - 1];
  const size = Math.round(size0 * (sp ? sp.size / 100 : 1));
  const want = sp && sp.pose !== 'auto' ? sp.pose : view ?? viewFor(mood);
  const place = !sp || sp.align === def.def.align ? '' : def.layout === 'row' ? (sp.align === 'left' ? 'order-first' : sp.align === 'right' ? 'order-last ml-auto' : 'mx-auto') : (sp.align === 'left' ? 'self-start' : sp.align === 'right' ? 'self-end' : 'self-center');
  const m = useMedia();
  const pick = want === 'side' ? (ch.sideItem ? 'char_side' : 'char_front') : (ch.frontItem ? 'char_front' : 'char_side');
  const item = pick === 'char_side' ? ch.sideItem : ch.frontItem;
  const h = Math.round(size * 150 / 140);
  if (sp && !sp.show) return null;
  return (
    <span className={clsx(place, 'relative inline-grid flex-none place-items-end justify-items-center', className)} style={{ width: size, height: h }} role="img" aria-label={`${ch.name} ${moodLabel[mood]}`}>
      <span className="pointer-events-none absolute inset-x-[8%] bottom-[2%] top-[12%] rounded-full bg-brand-400/25 blur-xl" aria-hidden="true" />
      {item ? (
        <MediaView item={item} prefs={m.prefs[pick]} saver={m.saver} className={clsx('relative drop-shadow-[0_6px_14px_rgb(var(--b-500)/.35)]', !still && (mood === 'cheer' ? 'animate-wiggle' : 'animate-bob'))} />
      ) : (
        <span className={clsx('relative mb-[8%] grid aspect-square w-[78%] place-items-center rounded-full border border-brand-300/30 bg-gradient-to-b from-brand-400/25 to-brand-700/10 text-brand-300', !still && 'animate-bob')}>
          <Sparkles size={Math.max(16, size * 0.3)} />
        </span>
      )}
    </span>
  );
}

/** ตัวละครพร้อมกล่องคำพูด */
export function MascotSay({ mood, children, size = 72, className, spot }: { mood: Mood; children: React.ReactNode; size?: number; className?: string; spot?: string }) {
  return (
    <div className={clsx('flex items-end gap-2', className)}>
      <Mascot mood={mood} size={size} spot={spot} className="flex-none" />
      <div className="neon relative mb-3 min-w-0 flex-1 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm">{children}</div>
    </div>
  );
}
