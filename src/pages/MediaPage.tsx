import { useState } from 'react';
import { Card, ConfirmButton, PageHeader } from '../components/ui';
import { MediaEditorSheet, MediaSlotRow } from '../components/MediaEditor';
import { useMedia } from '../context/MediaContext';
import { useUi } from '../context/UiContext';
import { SLOTS } from '../lib/media';
import { useData } from '../context/DataContext';

/** ศูนย์ตั้งค่ารูปและวิดีโอ: ทุกช่องเลือกได้ทั้งรูปและวิดีโอ เก็บในเครื่องนี้เท่านั้น */
export function MediaPage() {
  const m = useMedia(); const { toast } = useUi();
  const { data } = useData();
  const [open, setOpen] = useState<{ id: string; label?: string } | null>(null);
  const openSlot = (id: string, label?: string) => setOpen({ id, label });
  const items = [...data.debts.map((d) => ({ id: `debt:${d.id}`, label: `หนี้: ${d.creditor_name}` })), ...data.savingsGoals.map((g) => ({ id: `goal:${g.id}`, label: `เป้าหมาย: ${g.name}` }))];
  const groups = [...new Set(SLOTS.map((s) => s.group))];
  const count = Object.values(m.items).filter(Boolean).length;
  return (
    <div className="space-y-4">
      <PageHeader title="รูปและวิดีโอ" back />
      <p className="px-1 text-sm text-neutral-500">แตะช่องเพื่อเลือกรูปหรือวิดีโอ ปรับความชัด ความเบลอ การจัดภาพ และดูตัวอย่างก่อนกดใช้ ตั้งแล้ว {count} ช่อง</p>
      {groups.map((g) => (
        <Card key={g} className="!py-2">
          <p className="pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{g}</p>
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {SLOTS.filter((s) => s.group === g).map((s) => <MediaSlotRow key={s.id} id={s.id} onOpen={(id) => openSlot(id)} />)}
          </div>
        </Card>
      ))}
      {items.length > 0 && (
        <Card className="!py-2">
          <p className="pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">การ์ดเฉพาะใบ</p>
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {items.map((x) => <MediaSlotRow key={x.id} id={x.id} label={x.label} onOpen={(id) => openSlot(id, x.label)} />)}
          </div>
        </Card>
      )}
      <p className="px-1 text-xs text-neutral-500">รูปและวิดีโอเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้งและไฟล์สำรองข้อมูล ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกใหม่ สื่อทุกช่องอยู่หลังตัวเลข ปุ่ม และข้อความเสมอ</p>
      {count > 0 && <ConfirmButton onConfirm={async () => { await m.resetAll(); toast('ล้างรูปและวิดีโอทุกช่องแล้ว'); }}>ล้างรูปและวิดีโอทุกช่อง</ConfirmButton>}
      <MediaEditorSheet id={open?.id ?? null} label={open?.label} onClose={() => setOpen(null)} />
    </div>
  );
}
