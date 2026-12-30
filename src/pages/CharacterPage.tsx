import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MediaEditorSheet, MediaSlotRow } from '../components/MediaEditor';
import { useCharacter } from '../context/CharacterContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Field, Input, PageHeader, Seg } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { DEFAULT_CHAR_NAME, SPOTS } from '../lib/character';
import { Switch } from '../components/MediaEditor';

const ALIGN = { left: 'ซ้าย', center: 'กลาง', right: 'ขวา' } as const;
const POSE = { auto: 'ท่าตามอารมณ์', front: 'ด้านหน้า', side: 'ด้านข้าง' } as const;

/** ตั้งค่าตัวละครประจำแอป: เลือกรูปด้านหน้าและด้านข้างจากเครื่อง (ตัวละครเดียวกัน) เก็บในเครื่องนี้เท่านั้น */
export function CharacterPage() {
  const ch = useCharacter();
  const { toast } = useUi();
  const [name, setName] = useState(ch.name);
  const [open, setOpen] = useState<string | null>(null);
  const [openSpot, setOpenSpot] = useState<string | null>(null);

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
      <Card className="!py-2">
        <div className="flex items-center justify-between pb-1 pt-2"><p className="text-xs font-semibold text-neutral-500">ตัวละครในแต่ละจุด</p><button className="text-xs text-brand-600 dark:text-brand-300" onClick={() => { ch.resetSpots(); toast('คืนค่าตัวละครทุกจุดแล้ว'); }}>คืนค่าทุกจุด</button></div>
        <div className="divide-y divide-black/5 dark:divide-white/10">
          {SPOTS.map((d) => { const sp = ch.spots[d.id]; const isOpen = openSpot === d.id; return (
            <div key={d.id} className="py-2">
              <div className="flex items-center gap-3">
                <button className="press min-w-0 flex-1 text-left" onClick={() => setOpenSpot(isOpen ? null : d.id)}>
                  <span className="block truncate font-semibold">{d.label}</span>
                  <span className="block text-xs text-neutral-500">{sp.show ? `ขนาด ${sp.size}% · ${ALIGN[sp.align]} · ${POSE[sp.pose]}` : 'ซ่อนอยู่'}</span>
                </button>
                <Switch on={sp.show} onChange={(show) => ch.setSpot(d.id, { show })} label={`แสดงตัวละครที่${d.label}`} />
              </div>
              {isOpen && sp.show && (
                <div className="mt-3 space-y-3">
                  <div className={`flex min-h-[120px] items-end rounded-2xl bg-gradient-to-b from-brand-400/10 to-transparent p-3 ${d.layout === 'row' ? 'gap-3' : 'flex-col items-center'}`}>
                    <Mascot mood="happy" size={72} spot={d.id} className="flex-none" />
                    <span className="flex-1 rounded-xl bg-black/5 px-3 py-2 text-xs text-neutral-500 dark:bg-white/10">ตัวอย่างเนื้อหาในจุดนี้</span>
                  </div>
                  <label className="flex items-center gap-3 text-sm"><span className="w-16 flex-none">ขนาด</span><input type="range" min={50} max={200} value={sp.size} onChange={(e) => ch.setSpot(d.id, { size: Number(e.target.value) })} className="flex-1 accent-sky-400" aria-label="ขนาดตัวละคร" /><span className="w-12 text-right">{sp.size}%</span></label>
                  <Seg value={sp.align} onChange={(align) => ch.setSpot(d.id, { align })} options={[{ value: 'left', label: 'ซ้าย' }, { value: 'center', label: 'กลาง' }, { value: 'right', label: 'ขวา' }]} />
                  <Seg value={sp.pose} onChange={(pose) => ch.setSpot(d.id, { pose })} options={[{ value: 'auto', label: 'ตามอารมณ์' }, { value: 'front', label: 'ด้านหน้า' }, { value: 'side', label: 'ด้านข้าง' }]} />
                </div>
              )}
            </div>
          ); })}
        </div>
      </Card>
      <Link to="/settings/media" className="neon press flex items-center justify-between p-4 font-semibold">ตั้งรูปและวิดีโอจุดอื่น ๆ<ChevronRight size={18} className="text-neutral-400" /></Link>
      <MediaEditorSheet id={open} onClose={() => setOpen(null)} />
      <p className="px-1 text-xs text-neutral-500">รูปและวิดีโอเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้ง และไม่อยู่ในไฟล์สำรองข้อมูล แอปใช้ไฟล์เดิมทุกไบต์ ความละเอียด สัดส่วน และพื้นหลังโปร่งใสจึงเหมือนเดิม ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกรูปใหม่</p>
    </div>
  );
}
