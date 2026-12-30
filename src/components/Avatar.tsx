import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { avatarUrl } from '../services/receipts';
import { Mascot } from './Mascot';
import { clsx } from '../lib/format';

/** รูปโปรไฟล์: รูปที่อัปโหลด หรือน้องกล้าถ้ายังไม่มีรูป */
export function Avatar({ size = 44, version = 0, className }: { size?: number; version?: number; className?: string }) {
  const { user } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    let live = true;
    avatarUrl(user.id).then((u) => live && setUrl(u)).catch(() => {});
    return () => { live = false; };
  }, [user, version]);
  return (
    <span className={clsx('grid flex-none place-items-center overflow-hidden rounded-full bg-brand-50 ring-2 ring-white dark:bg-brand-500/15 dark:ring-ink-800', className)} style={{ width: size, height: size }}>
      {url ? <img src={url} alt="รูปโปรไฟล์" className="h-full w-full object-cover" onError={() => setUrl(null)} /> : <Mascot mood="happy" size={size * 0.9} still wallet={false} />}
    </span>
  );
}
