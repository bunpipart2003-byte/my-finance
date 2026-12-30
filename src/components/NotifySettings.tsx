import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card } from './ui';
import { clsx } from '../lib/format';
import { getNotifyPrefs, NOTIFY_HOURS, setNotifyPrefs, syncNotifications, testNotification } from '../lib/notify';

/** ตั้งค่าแจ้งเตือนวันจ่ายหนี้และบิลบนมือถือ */
export function NotifySettings() {
  const { data, setLocal } = useData();
  const { toast } = useUi();
  const [p, setP] = useState<{ on: boolean; hour: number } | null>(null);
  const native = Capacitor.isNativePlatform();
  useEffect(() => { void getNotifyPrefs().then(setP); }, []);
  if (!native || !p) return null;

  async function save(next: { on: boolean; hour: number }) {
    setP(next);
    await setNotifyPrefs(next);
    try { setLocal('notifications', await syncNotifications(data)); } catch { /* ตั้งใหม่ตอนเปิดแอปครั้งหน้า */ }
    toast(next.on ? `จะเตือนเวลา ${String(next.hour).padStart(2, '0')}:00` : 'ปิดแจ้งเตือนบนมือถือแล้ว');
  }

  return (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300"><BellRing size={18} /></span>แจ้งเตือนบนมือถือ</h2>
      <div className="space-y-4">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span><span className="block font-medium">เตือนก่อนวันจ่ายหนี้และบิล</span><span className="block text-xs text-neutral-500">จำนวนวันที่เตือนล่วงหน้า ตั้งแยกได้ในหน้าแก้ไขหนี้และบิลแต่ละรายการ</span></span>
          <button role="switch" aria-checked={p.on} onClick={() => save({ ...p, on: !p.on })} className={clsx('relative h-7 w-12 flex-none rounded-full transition', p.on ? 'bg-brand-500' : 'bg-black/15 dark:bg-white/15')} aria-label="เตือนก่อนวันจ่ายหนี้และบิล">
            <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', p.on ? 'left-6' : 'left-1')} />
          </button>
        </label>
        {p.on && (
          <div>
            <p className="mb-2 text-sm text-neutral-500">เวลาที่เตือน</p>
            <div className="grid grid-cols-5 gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5">
              {NOTIFY_HOURS.map((h) => (
                <button key={h} onClick={() => save({ ...p, hour: h })} aria-pressed={p.hour === h}
                  className={clsx('h-10 rounded-xl text-sm font-semibold', p.hour === h ? 'bg-white text-brand-700 shadow-sm dark:bg-ink-700 dark:text-brand-300' : 'text-neutral-500')}>{String(h).padStart(2, '0')}:00</button>
              ))}
            </div>
          </div>
        )}
        <Button variant="soft" block onClick={async () => {
          const r = await testNotification().catch(() => 'denied' as const);
          toast(r === 'ok' ? 'อีก 5 วินาทีจะมีแจ้งเตือนทดลองเด้งขึ้น' : 'มือถือยังไม่อนุญาตให้แอปแจ้งเตือน เปิดได้ในตั้งค่าของเครื่อง', r === 'ok' ? 'ok' : 'err');
        }}>ทดลองแจ้งเตือน</Button>
      </div>
    </Card>
  );
}
