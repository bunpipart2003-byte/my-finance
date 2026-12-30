import { useState } from 'react';
import { Card, ConfirmButton, PageHeader } from '../components/ui';
import { MediaEditorSheet, MediaSlotRow } from '../components/MediaEditor';
import { useMedia } from '../context/MediaContext';
import { useUi } from '../context/UiContext';
import { SLOTS } from '../lib/media';

/** ศูนย์ตั้งค่ารูปและวิดีโอ: ทุกช่องเลือกได้ทั้งรูปและวิดีโอ เก็บในเครื่องนี้เท่านั้น */
export function MediaPage() {
  const m = useMedia(); const { toast } = useUi();
  const [open, setOpen] = useState<string | null>(null);
  const groups = [...new Set(SLOTS.map((s) => s.group))];
  const count = SLOTS.filter((s) => m.items[s.id]).length;
  return (
    <div className="space-y-4">
      <PageHeader title="รูปและวิดีโอ" back />
      <p className="px-1 text-sm text-neutral-500">แตะช่องเพื่อเลือกรูปหรือวิดีโอ ปรับความชัด ความเบลอ การจัดภาพ และดูตัวอย่างก่อนกดใช้ ตั้งแล้ว {count} จาก {SLOTS.length} ช่อง</p>
      {groups.map((g) => (
        <Card key={g} className="!py-2">
          <p className="pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{g}</p>
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {SLOTS.filter((s) => s.group === g).map((s) => <MediaSlotRow key={s.id} id={s.id} onOpen={setOpen} />)}
          </div>
        </Card>
      ))}
      <p className="px-1 text-xs text-neutral-500">รูปและวิดีโอเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้งและไฟล์สำรองข้อมูล ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกใหม่ สื่อทุกช่องอยู่หลังตัวเลข ปุ่ม และข้อความเสมอ</p>
      {count > 0 && <ConfirmButton onConfirm={async () => { await m.resetAll(); toast('ล้างรูปและวิดีโอทุกช่องแล้ว'); }}>ล้างรูปและวิดีโอทุกช่อง</ConfirmButton>}
      <MediaEditorSheet id={open} onClose={() => setOpen(null)} />
    </div>
  );
}
