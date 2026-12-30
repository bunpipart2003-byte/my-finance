import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MediaEditorSheet, MediaSlotRow } from '../components/MediaEditor';
import { useCharacter } from '../context/CharacterContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Field, Input, PageHeader } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { DEFAULT_CHAR_NAME } from '../lib/character';

/** ตั้งค่าตัวละครประจำแอป: เลือกรูปด้านหน้าและด้านข้างจากเครื่อง (ตัวละครเดียวกัน) เก็บในเครื่องนี้เท่านั้น */
export function CharacterPage() {
  const ch = useCharacter();
  const { toast } = useUi();
  const [name, setName] = useState(ch.name);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <PageHeader title="ตัวละครประจำแอป" back />
      <Card className="flex items-center gap-3">
        <Mascot mood="happy" view="front" size={84} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{ch.front || ch.side ? `สวัสดี ฉันคือ ${ch.name}` : 'ยังไม่มีตัวละคร'}</p>
          <p className="text-sm text-neutral-500">{ch.front || ch.side ? 'จะอยู่ในหน้าแรก หน้าโหลด หน้าเข้าสู่ระบบ หน้าว่าง และตอนบันทึกสำเร็จ' : 'เลือกรูปด้านหน้าและด้านข้างด้านล่าง'}</p>
        </div>
      </Card>
      <Field label="ชื่อตัวละคร">
        <div className="flex gap-2"><Input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder={DEFAULT_CHAR_NAME} /><Button variant="soft" onClick={() => { ch.rename(name); toast('บันทึกชื่อแล้ว'); }}>บันทึก</Button></div>
      </Field>
      <Card className="!py-2">
        <p className="pb-1 pt-2 text-xs font-semibold text-neutral-500">รูปหรือวิดีโอของตัวละคร</p>
        <div className="divide-y divide-black/5 dark:divide-white/10">
          <MediaSlotRow id="char_front" onOpen={setOpen} />
          <MediaSlotRow id="char_side" onOpen={setOpen} />
        </div>
      </Card>
      <Link to="/settings/media" className="neon press flex items-center justify-between p-4 font-semibold">ตั้งรูปและวิดีโอจุดอื่น ๆ<ChevronRight size={18} className="text-neutral-400" /></Link>
      <MediaEditorSheet id={open} onClose={() => setOpen(null)} />
      <p className="px-1 text-xs text-neutral-500">รูปและวิดีโอเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้ง และไม่อยู่ในไฟล์สำรองข้อมูล แอปใช้ไฟล์เดิมทุกไบต์ ความละเอียด สัดส่วน และพื้นหลังโปร่งใสจึงเหมือนเดิม ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกรูปใหม่</p>
    </div>
  );
}
