import { useEffect, useRef, useState } from 'react';
import { useCharacter } from '../context/CharacterContext';

/** วิดีโอพื้นหลังจาง ๆ หน้าใส่ PIN: ปิดเสียง วนซ้ำ เบลอเล็กน้อย มีสีธีมทับ อยู่ล่างสุด กดผ่านได้ ไม่บังเลขหรือปุ่ม
 *  หยุดเล่นเมื่อแบตต่ำกว่า 20% และไม่ได้ชาร์จ หรือเครื่องตั้งให้ลดภาพเคลื่อนไหว */
export function LockVideo() {
  const { video, videoPrefs } = useCharacter();
  const ref = useRef<HTMLVideoElement>(null);
  const [save, setSave] = useState(false);
  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let bat: { level: number; charging: boolean; addEventListener: (e: string, f: () => void) => void } | null = null;
    const check = () => setSave(rm.matches || (!!bat && bat.level < 0.2 && !bat.charging));
    check();
    const nav = navigator as Navigator & { getBattery?: () => Promise<typeof bat> };
    nav.getBattery?.().then((b) => { bat = b; check(); b?.addEventListener('levelchange', check); b?.addEventListener('chargingchange', check); }).catch(() => {});
    rm.addEventListener('change', check);
    return () => rm.removeEventListener('change', check);
  }, []);
  useEffect(() => { const v = ref.current; if (!v) return; if (save) v.pause(); else void v.play().catch(() => {}); }, [save, video]);
  if (!video || !videoPrefs.on) return null;
  return (
    <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden" aria-hidden="true">
      <video ref={ref} src={video} muted loop playsInline autoPlay={!save} preload="auto" disablePictureInPicture
        className="h-full w-full scale-110 object-cover blur-[2px]" style={{ opacity: videoPrefs.opacity / 100 }} />
      <div className="absolute inset-0 bg-gradient-to-b from-brand-900/40 via-transparent to-brand-900/60" />
    </div>
  );
}
