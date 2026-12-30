import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { tap } from '../lib/haptics';

const TRIGGER = 72;

/** ดึงหน้าจอลงจากบนสุดเพื่อโหลดข้อมูลล่าสุดจากฐานข้อมูล (ไม่แก้ไขข้อมูล) */
export function PullToRefresh() {
  const { reload } = useData();
  const { toast } = useUi();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const st = useRef<{ y: number; on: boolean; d: number }>({ y: 0, on: false, d: 0 });

  useEffect(() => {
    const blocked = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('[role="dialog"],input,textarea,select,.recharts-wrapper');
    const start = (e: TouchEvent) => { st.current = { y: e.touches[0].clientY, on: window.scrollY <= 0 && !busy && !blocked(e.target), d: 0 }; };
    const move = (e: TouchEvent) => {
      if (!st.current.on) return;
      const d = e.touches[0].clientY - st.current.y;
      if (d <= 0 || window.scrollY > 0) { st.current.d = 0; setPull(0); return; }
      const v = Math.min(110, d * 0.5);
      if (st.current.d < TRIGGER && v >= TRIGGER) tap();
      st.current.d = v; setPull(v);
    };
    const end = async () => {
      const go = st.current.on && st.current.d >= TRIGGER;
      st.current.on = false; setPull(0);
      if (!go) return;
      setBusy(true);
      try { await reload(); toast('อัปเดตข้อมูลล่าสุดแล้ว'); } catch { toast('โหลดไม่สำเร็จ ลองใหม่อีกครั้ง', 'err'); } finally { setBusy(false); }
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end);
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); };
  }, [busy, reload, toast]);

  const h = busy ? 52 : pull;
  if (!h) return null;
  return (
    <div className="flex items-end justify-center overflow-hidden" style={{ height: h }} aria-live="polite">
      <span className={`mb-2 grid h-9 w-9 place-items-center rounded-full bg-white text-brand-600 shadow ring-1 ring-black/5 dark:bg-ink-800 dark:ring-white/10 ${busy ? 'animate-spin' : ''}`} style={busy ? undefined : { transform: `rotate(${pull * 3}deg)`, opacity: Math.min(1, pull / TRIGGER) }}>
        <RefreshCw size={18} />
      </span>
      <span className="sr-only">{busy ? 'กำลังโหลดข้อมูล' : pull >= TRIGGER ? 'ปล่อยเพื่อรีเฟรช' : 'ดึงลงเพื่อรีเฟรช'}</span>
    </div>
  );
}
