import { useState } from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { Button, Card, PageHeader, Seg } from '../components/ui';
import { Switch } from '../components/MediaEditor';
import { useUi } from '../context/UiContext';
import { FONT_SIZES, saveFontSize, savedFontSize, type FontSize } from '../lib/theme';
import { HOME_SECTIONS, saveHomeLayout, useHomeLayout } from '../lib/homeLayout';

/** การแสดงผล: ขนาดตัวอักษร และปรับแต่งหน้าหลัก */
export function DisplayPage() {
  const { toast } = useUi();
  const [fs, setFs] = useState<FontSize>(savedFontSize());
  const l = useHomeLayout();
  const label = (id: string) => HOME_SECTIONS.find((s) => s.id === id)?.label ?? id;
  const move = (i: number, d: number) => { const o = [...l.order]; const j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; saveHomeLayout({ ...l, order: o }); };
  return (
    <div className="space-y-4">
      <PageHeader title="การแสดงผล" back />
      <Card>
        <p className="font-semibold">ขนาดตัวอักษร</p>
        <p className="mb-3 text-xs text-neutral-500">ขยายตัวหนังสือและระยะห่างทั้งแอปพร้อมกัน</p>
        <Seg value={fs} onChange={(v) => { setFs(v); saveFontSize(v); }} options={FONT_SIZES.map((f) => ({ value: f.value, label: f.label }))} />
        <p className="mt-3 rounded-2xl bg-black/5 p-3 text-center dark:bg-white/5">ตัวอย่างข้อความ <b className="num">12,345.67 ฿</b></p>
      </Card>
      <Card>
        <p className="font-semibold">ปรับแต่งหน้าหลัก</p>
        <p className="mb-2 text-xs text-neutral-500">เลือกส่วนที่จะแสดง และกดลูกศรเพื่อเลื่อนขึ้นลง การ์ดยอดเงินอยู่บนสุดเสมอ</p>
        <div className="divide-y divide-black/5 dark:divide-white/10">
          {l.order.map((id, i) => {
            const on = !l.hidden.includes(id);
            return (
              <div key={id} className="flex items-center gap-2 py-2">
                <span className={`min-w-0 flex-1 text-sm ${on ? '' : 'text-neutral-400 line-through'}`}>{label(id)}</span>
                <button className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`เลื่อน ${label(id)} ขึ้น`}><ArrowUp size={17} /></button>
                <button className="grid h-9 w-9 place-items-center rounded-full disabled:opacity-30" disabled={i === l.order.length - 1} onClick={() => move(i, 1)} aria-label={`เลื่อน ${label(id)} ลง`}><ArrowDown size={17} /></button>
                <Switch on={on} label={`แสดง ${label(id)}`} onChange={(v) => saveHomeLayout({ ...l, hidden: v ? l.hidden.filter((x) => x !== id) : [...l.hidden, id] })} />
              </div>
            );
          })}
        </div>
        <Button variant="ghost" block className="mt-3" onClick={() => { saveHomeLayout(null); toast('คืนค่าหน้าหลักแล้ว'); }}><RotateCcw size={16} />คืนค่าหน้าหลักเริ่มต้น</Button>
      </Card>
    </div>
  );
}
