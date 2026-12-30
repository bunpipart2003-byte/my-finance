import { useState } from 'react';
import { thaiError } from '../../lib/supabase';
import { useUi } from '../../context/UiContext';

/** จัดการสถานะ กำลังบันทึก / สำเร็จ / ผิดพลาด และกันการกดซ้ำ */
export function useSave() {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>, ok?: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setErr(null);
    try {
      await fn();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      const m = thaiError(e);
      setErr(m);
      toast(m, 'err');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, err, setErr, run };
}
