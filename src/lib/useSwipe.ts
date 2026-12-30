import { useEffect, useRef } from 'react';

/** ปัดซ้าย/ขวาบนหน้าจอเพื่อเปลี่ยนช่วงเวลา (ปัดซ้าย = ถัดไป ปัดขวา = ก่อนหน้า)
 *  ไม่ทำงานในหน้าต่างเด้ง ช่องกรอก กราฟ หรือแถบที่เลื่อนแนวนอนได้ เพื่อไม่ชนกับการใช้งานอื่น */
export function useSwipe(onPrev: () => void, onNext: () => void, enabled = true) {
  const cb = useRef({ onPrev, onNext });
  cb.current = { onPrev, onNext };
  useEffect(() => {
    if (!enabled) return;
    let x0 = 0, y0 = 0, t0 = 0, ok = false;
    const blocked = (el: EventTarget | null) => {
      for (let n = el as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
        if (n.matches?.('[role="dialog"],[role="alertdialog"],input,textarea,select,.recharts-wrapper,[data-noswipe],nav')) return true;
        const st = getComputedStyle(n);
        if ((st.overflowX === 'auto' || st.overflowX === 'scroll') && n.scrollWidth > n.clientWidth) return true;
      }
      return document.body.style.overflow === 'hidden';
    };
    const start = (e: TouchEvent) => { if (e.touches.length !== 1) { ok = false; return; } ok = !blocked(e.target); x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); };
    const end = (e: TouchEvent) => {
      if (!ok) return; ok = false;
      const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (x0 < 24 || x0 > window.innerWidth - 24) return; // ขอบจอเป็นท่าย้อนกลับของระบบ
      if (dx < 0) cb.current.onNext(); else cb.current.onPrev();
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchend', end, { passive: true });
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchend', end); };
  }, [enabled]);
}
