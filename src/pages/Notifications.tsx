import { Bell, CheckCheck } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Empty, PageHeader } from '../components/ui';
import { supabase, thaiError } from '../lib/supabase';
import { fmtDate } from '../lib/format';

export function Notifications() {
  const { data, update, setLocal } = useData();
  const { toast } = useUi();
  const list = data.notifications;
  const unread = list.filter((n) => !n.read_at);

  async function readAll() {
    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from('notifications').update({ read_at: now }).is('read_at', null);
      if (error) throw error;
      setLocal('notifications', list.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    } catch (e) { toast(thaiError(e), 'err'); }
  }

  return (
    <div>
      <PageHeader title="การแจ้งเตือน" back right={unread.length > 0 ? <Button variant="ghost" className="h-10 px-3 text-sm" onClick={readAll}><CheckCheck size={16} />อ่านทั้งหมด</Button> : undefined} />
      {list.length === 0 ? <Empty icon={<Bell size={40} />} title="ยังไม่มีการแจ้งเตือน" text="แอปจะเตือนก่อนวันชำระหนี้ วันจ่ายบิล วันเงินเดือนเข้า และเมื่อใช้เงินใกล้หมดงบ" /> : (
        <Card className="py-1">
          {list.map((n) => (
            <button key={n.id} onClick={() => !n.read_at && update('notifications', n.id, { read_at: new Date().toISOString() }).catch(() => {})}
              className="flex w-full gap-3 border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
              <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${n.read_at ? 'bg-transparent' : 'bg-brand-500'}`} />
              <span className="min-w-0 flex-1">
                <span className={`block ${n.read_at ? 'text-neutral-500' : 'font-semibold'}`}>{n.title}</span>
                {n.body && <span className="block text-sm text-neutral-500">{n.body}</span>}
                <span className="block text-xs text-neutral-400">{fmtDate(n.due_date)}</span>
              </span>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
