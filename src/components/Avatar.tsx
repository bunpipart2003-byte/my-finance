import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { avatarUrl } from '../services/receipts';
import { UserRound } from 'lucide-react';
import { clsx } from '../lib/format';

/** รูปโปรไฟล์: รูปที่อัปโหลด หรือตัวละครถ้ายังไม่มีรูป */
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
      {url ? <img src={url} alt="รูปโปรไฟล์" className="h-full w-full object-cover" onError={() => setUrl(null)} /> : <UserRound size={size * 0.5} className="text-brand-600 dark:text-brand-300" />}
    </span>
  );
}
