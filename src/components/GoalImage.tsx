import { MediaLayer } from './Media';
import { useMedia } from '../context/MediaContext';
import { useEffect, useState } from 'react';
import { GraduationCap, Heart, Home, Car, Plane, ShieldCheck, Smartphone, PiggyBank, Gift, Baby, type LucideIcon } from 'lucide-react';
import { receiptUrl } from '../services/receipts';
import { clsx } from '../lib/format';

/** ภาพสำเร็จรูปของเป้าหมายออม (เก็บในฐานข้อมูลเป็น preset:ชื่อ) */
export const GOAL_PRESETS: { key: string; label: string; Icon: LucideIcon; bg: string; fg: string }[] = [
  { key: 'piggy', label: 'ออมทั่วไป', Icon: PiggyBank, bg: '#d1fae5', fg: '#059669' },
  { key: 'travel', label: 'เที่ยว', Icon: Plane, bg: '#e0f2fe', fg: '#0284c7' },
  { key: 'home', label: 'บ้าน', Icon: Home, bg: '#ede9fe', fg: '#7c3aed' },
  { key: 'car', label: 'รถ', Icon: Car, bg: '#ccfbf1', fg: '#0f766e' },
  { key: 'gadget', label: 'มือถือ/ของใช้', Icon: Smartphone, bg: '#dbeafe', fg: '#2563eb' },
  { key: 'emergency', label: 'เงินฉุกเฉิน', Icon: ShieldCheck, bg: '#fef3c7', fg: '#b45309' },
  { key: 'education', label: 'การศึกษา', Icon: GraduationCap, bg: '#e0e7ff', fg: '#4f46e5' },
  { key: 'family', label: 'ครอบครัว', Icon: Baby, bg: '#ffe4e6', fg: '#e11d48' },
  { key: 'wedding', label: 'แต่งงาน', Icon: Heart, bg: '#fce7f3', fg: '#db2777' },
  { key: 'gift', label: 'ของขวัญ', Icon: Gift, bg: '#fee2e2', fg: '#dc2626' },
];

export function GoalImage({ image, className, rounded = 'rounded-2xl' }: { image?: string | null; className?: string; rounded?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const isPreset = !image || image.startsWith('preset:');
  const cover = useMedia().active('goal_cover') && isPreset;
  useEffect(() => {
    setUrl(null);
    if (!image || isPreset) return;
    let live = true;
    receiptUrl(image).then((u) => live && setUrl(u)).catch(() => {});
    return () => { live = false; };
  }, [image, isPreset]);
  if (!isPreset) return <div className={clsx('overflow-hidden bg-cream-200', rounded, className)}>{url && <img src={url} alt="" className="h-full w-full object-cover" />}</div>;
  if (cover) return <div className={clsx('relative overflow-hidden bg-brand-900', rounded, className)}><MediaLayer slot="goal_cover" tone="dark" /></div>;
  const p = GOAL_PRESETS.find((x) => `preset:${x.key}` === image) ?? GOAL_PRESETS[0];
  return (
    <div className={clsx('goal-preset relative grid place-items-center overflow-hidden', rounded, className)} style={{ '--gb': p.bg, '--gf': p.fg } as React.CSSProperties}>
      <span className="absolute -right-4 -top-4 h-16 w-16 rounded-full bg-white/40" />
      <span className="absolute -bottom-6 -left-3 h-14 w-14 rounded-full bg-white/30" />
      <p.Icon className="relative h-1/2 w-1/2" strokeWidth={1.8} />
    </div>
  );
}
