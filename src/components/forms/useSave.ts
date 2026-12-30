import { useState } from 'react';
import { thaiError } from '../../lib/supabase';
import { useUi } from '../../context/UiContext';
import { tap, warn } from '../../lib/haptics';

/** จัดการสถานะ กำลังบันทึก / สำเร็จ / ผิดพลาด และกันการกดซ้ำ */
export function useSave() {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, ok?: string): Promise<boolean> {
    if (busy) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const m = 'ตอนนี้ไม่มีอินเทอร์เน็ต ยังบันทึกไม่ได้ ลองใหม่เมื่อออนไลน์';
      setErr(m); warn(); toast(m, 'warn'); return false;
    }
    setBusy(true);
    setErr(null);
    try {
      await fn();
      tap();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      const m = thaiError(e);
      setErr(m);
      warn();
      toast(m, 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, err, setErr, run };
}
