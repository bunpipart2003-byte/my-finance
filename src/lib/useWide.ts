import { useEffect, useState } from 'react';

/** จอกว้าง (คอม) ตั้งแต่ 1024px ขึ้นไป */
export function useWide(min = 1024) {
  const q = () => typeof window !== 'undefined' && window.matchMedia(`(min-width: ${min}px)`).matches;
  const [w, setW] = useState(q);
  useEffect(() => { const m = window.matchMedia(`(min-width: ${min}px)`); const f = () => setW(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [min]);
  return w;
}
