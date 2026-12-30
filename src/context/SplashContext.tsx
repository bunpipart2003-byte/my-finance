import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

/** สถานะหน้าเปิดแอป: แต่ละขั้นรายงานความคืบหน้าจริงเข้ามา */
export const SPLASH_STEPS = ['กำลังเตรียมระบบ...', 'กำลังโหลดข้อมูล...', 'กำลังตรวจสอบความปลอดภัย...', 'เตรียมพร้อมแล้ว!'];

interface SplashState {
  step: number;
  pct: number;
  error: string | null;
  retry: (() => void) | null;
  /** โหลดครบแล้ว (หน้าถัดไปเริ่มแสดงอยู่ใต้หน้าเปิดแอปได้) */
  ready: boolean;
  /** หน้าเปิดแอปเล่นภาพตอนจบเสร็จและหายไปแล้ว */
  finished: boolean;
}
interface SplashCtx extends SplashState {
  report: (step: number, pct: number) => void;
  fail: (msg: string, retry: () => void) => void;
  complete: () => void;
  finish: () => void;
}
const Ctx = createContext<SplashCtx | null>(null);

export function SplashProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<SplashState>({ step: 0, pct: 0, error: null, retry: null, ready: false, finished: false });
  // ตัวเลขเดินหน้าอย่างเดียว ไม่ถอยหลัง
  const report = useCallback((step: number, pct: number) => setS((x) => {
    if (x.ready) return x;
    const st = Math.max(x.step, step), p = Math.max(x.pct, Math.min(99, Math.round(pct)));
    return st === x.step && p === x.pct && !x.error ? x : { ...x, step: st, pct: p, error: null, retry: null };
  }), []);
  const fail = useCallback((msg: string, retry: () => void) => setS((x) => (x.error === msg ? x : { ...x, error: msg, retry })), []);
  const complete = useCallback(() => setS((x) => (x.ready ? x : { ...x, step: 3, pct: 100, error: null, retry: null, ready: true })), []);
  const finish = useCallback(() => setS((x) => ({ ...x, finished: true })), []);
  const value = useMemo(() => ({ ...s, report, fail, complete, finish }), [s, report, fail, complete, finish]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSplash() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSplash must be inside SplashProvider');
  return c;
}
