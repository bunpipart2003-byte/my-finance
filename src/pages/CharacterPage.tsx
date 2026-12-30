import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useCharacter } from '../context/CharacterContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Field, Input, PageHeader } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { DEFAULT_CHAR_NAME, type View } from '../lib/character';

/** ตั้งค่าตัวละครประจำแอป: เลือกรูปด้านหน้าและด้านข้างจากเครื่อง (ตัวละครเดียวกัน) เก็บในเครื่องนี้เท่านั้น */
export function CharacterPage() {
  const ch = useCharacter();
  const { toast } = useUi();
  const [name, setName] = useState(ch.name);
  const [busy, setBusy] = useState<View | null>(null);
  const inputs = { front: useRef<HTMLInputElement>(null), side: useRef<HTMLInputElement>(null) };

  async function pick(v: View, f: File | undefined) {
    if (!f) return;
    setBusy(v);
    try { await ch.set(v, f); toast(v === 'front' ? 'ตั้งรูปด้านหน้าแล้ว' : 'ตั้งรูปด้านข้างแล้ว'); }
    catch (e) { toast(e instanceof Error ? e.message : 'บันทึกรูปไม่สำเร็จ', 'err'); }
    finally { setBusy(null); }
  }
  const slot = (v: View, label: string, hint: string) => {
    const url = v === 'front' ? ch.front : ch.side;
    return (
      <Card className="!p-3">
        <p className="font-semibold">{label}</p>
        <p className="mb-2 text-xs text-neutral-500">{hint}</p>
        <div className="grid h-56 place-items-center overflow-hidden rounded-2xl bg-gradient-to-b from-brand-400/15 to-transparent">
          {url ? <img src={url} alt={label} className="h-full w-full object-contain" /> : <span className="text-sm text-neutral-500">ยังไม่ได้เลือกรูป</span>}
        </div>
        <div className="mt-2 flex gap-2">
          <Button variant="ghost" className="flex-1" loading={busy === v} onClick={() => inputs[v].current?.click()}><ImagePlus size={17} />{url ? 'เปลี่ยนรูป' : 'เลือกรูป'}</Button>
          {url && <Button variant="danger" className="px-3" aria-label={`ลบ${label}`} onClick={async () => { await ch.remove(v); toast('ลบรูปแล้ว'); }}><Trash2 size={17} /></Button>}
        </div>
        <input ref={inputs[v]} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void pick(v, e.target.files?.[0]); e.target.value = ''; }} />
      </Card>
    );
  };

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
      <div className="grid grid-cols-2 gap-3">
        {slot('front', 'มองด้านหน้า', 'ใช้ในหน้าแรก ตอนดีใจ ให้กำลังใจ')}
        {slot('side', 'มองด้านข้าง', 'ใช้ตอนสบาย ๆ หรือหน้าว่าง')}
      </div>
      <p className="px-1 text-xs text-neutral-500">รูปเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้ง และไม่อยู่ในไฟล์สำรองข้อมูล แอปใช้ไฟล์เดิมทุกไบต์ ความละเอียด สัดส่วน และพื้นหลังโปร่งใสจึงเหมือนเดิม ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกรูปใหม่</p>
    </div>
  );
}
