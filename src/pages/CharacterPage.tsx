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
  const vRef = useRef<HTMLInputElement>(null);
  const [vBusy, setVBusy] = useState(false);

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
          <p className="text-sm text-neutral-500">{ch.front || ch.side ? 'จะอยู่ในหน้าแรก หน้าโหลด หน้าเข้าสู่ระบบ หน้าว่าง และตอนบันทึกสำเร็จ (หน้าใส่ PIN ใช้วิดีโอพื้นหลังแทน)' : 'เลือกรูปด้านหน้าและด้านข้างด้านล่าง'}</p>
        </div>
      </Card>
      <Field label="ชื่อตัวละคร">
        <div className="flex gap-2"><Input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder={DEFAULT_CHAR_NAME} /><Button variant="soft" onClick={() => { ch.rename(name); toast('บันทึกชื่อแล้ว'); }}>บันทึก</Button></div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {slot('front', 'มองด้านหน้า', 'ใช้ในหน้าแรก ตอนดีใจ ให้กำลังใจ')}
        {slot('side', 'มองด้านข้าง', 'ใช้ตอนสบาย ๆ หรือหน้าว่าง')}
      </div>
      <Card className="space-y-3 !p-3">
        <div className="flex items-center justify-between gap-2">
          <div><p className="font-semibold">วิดีโอพื้นหลังหน้าใส่ PIN</p><p className="text-xs text-neutral-500">แสดงจาง ๆ หลังหน้าใส่ PIN ปิดเสียง วนซ้ำ</p></div>
          {ch.video && <input type="checkbox" className="h-5 w-5 accent-sky-400" aria-label="เปิดวิดีโอพื้นหลัง" checked={ch.videoPrefs.on} onChange={(e) => ch.setVidPrefs({ ...ch.videoPrefs, on: e.target.checked })} />}
        </div>
        <div className="relative grid h-40 place-items-center overflow-hidden rounded-2xl bg-brand-900">
          {ch.video ? <video src={ch.video} muted loop playsInline autoPlay className="h-full w-full object-cover blur-[2px]" style={{ opacity: ch.videoPrefs.opacity / 100 }} /> : <span className="text-sm text-white/70">ยังไม่ได้เลือกวิดีโอ</span>}
          {ch.video && <span className="absolute text-sm font-semibold text-white">ตัวอย่างความจาง {ch.videoPrefs.opacity}%</span>}
        </div>
        {ch.video && (
          <label className="flex items-center gap-3 text-sm">ความจาง
            <input type="range" min={5} max={40} step={1} value={ch.videoPrefs.opacity} onChange={(e) => ch.setVidPrefs({ ...ch.videoPrefs, opacity: Number(e.target.value) })} className="flex-1 accent-sky-400" aria-label="ความชัดของวิดีโอ" />
            <span className="w-10 text-right">{ch.videoPrefs.opacity}%</span>
          </label>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" loading={vBusy} onClick={() => vRef.current?.click()}><ImagePlus size={17} />{ch.video ? 'เปลี่ยนวิดีโอ' : 'เลือกวิดีโอ'}</Button>
          {ch.video && <Button variant="danger" className="px-3" aria-label="ลบวิดีโอพื้นหลัง" onClick={async () => { await ch.removeVid(); toast('ลบวิดีโอแล้ว'); }}><Trash2 size={17} /></Button>}
        </div>
        <input ref={vRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setVBusy(true); try { await ch.setVid(f); toast('ตั้งวิดีโอพื้นหลังแล้ว'); } catch (er) { toast(er instanceof Error ? er.message : 'บันทึกวิดีโอไม่สำเร็จ', 'err'); } finally { setVBusy(false); } }} />
        <p className="text-xs text-neutral-500">วิดีโอหยุดเล่นเองเมื่อแบตต่ำกว่า 20% และไม่ได้ชาร์จ หรือเมื่อเครื่องตั้งให้ลดภาพเคลื่อนไหว</p>
      </Card>
      <p className="px-1 text-xs text-neutral-500">รูปและวิดีโอเก็บไว้ในมือถือเครื่องนี้เท่านั้น ไม่อัปโหลดขึ้นอินเทอร์เน็ต ไม่อยู่ในไฟล์ติดตั้ง และไม่อยู่ในไฟล์สำรองข้อมูล แอปใช้ไฟล์เดิมทุกไบต์ ความละเอียด สัดส่วน และพื้นหลังโปร่งใสจึงเหมือนเดิม ถ้าลบแอปหรือล้างข้อมูลแอป ต้องเลือกรูปใหม่</p>
    </div>
  );
}
