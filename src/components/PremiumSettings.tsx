import { useEffect, useState } from 'react';
import { Copy, Info, Monitor, Share2, ShieldCheck } from 'lucide-react';
import { Button, Card, Sheet } from './ui';
import { Switch } from './MediaEditor';
import { useUi } from '../context/UiContext';
import { getScreenGuard, isNative, setScreenGuard } from '../lib/security';
import { WEB_URL, computerLink, thaiError } from '../lib/supabase';

const Row = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3 py-1.5"><span className="min-w-0"><span className="block font-medium">{title}</span>{hint && <span className="block text-xs text-neutral-500">{hint}</span>}</span>{children}</div>
);

/** กันแคปหน้าจอและอัดหน้าจอ (ค่าเริ่มต้นปิด) */
export function ScreenGuardToggle() {
  const { toast } = useUi();
  const [on, setOn] = useState(false);
  useEffect(() => { void getScreenGuard().then(setOn); }, []);
  if (!isNative) return <Row title="ป้องกันการแคปหน้าจอ" hint="ใช้ได้ในแอปบน Android เท่านั้น"><span className="text-xs text-neutral-500">ไม่มีบนเว็บ</span></Row>;
  return (
    <Row title="ป้องกันการแคปหน้าจอ" hint="เปิดแล้วแคปหรืออัดหน้าจอแอปนี้ไม่ได้ และหน้าแอปจะไม่โชว์ในรายการแอปล่าสุด">
      <Switch on={on} label="ป้องกันการแคปหน้าจอ" onChange={async (v) => { try { setOn(await setScreenGuard(v)); toast(v ? 'เปิดป้องกันการแคปหน้าจอแล้ว' : 'ปิดป้องกันการแคปหน้าจอแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }} />
    </Row>
  );
}

/** ข้อมูลแอป */
export function AppInfo() {
  return (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300"><Info size={18} /></span>ข้อมูลแอป</h2>
      <div className="space-y-1 text-sm">
        <p className="flex justify-between"><span className="text-neutral-500">ชื่อแอป</span><span>MY FINANCE Premium</span></p>
        <p className="flex justify-between"><span className="text-neutral-500">รุ่น</span><span>{__APP_VERSION__}</span></p>
        <p className="flex justify-between"><span className="text-neutral-500">ข้อมูลเก็บที่</span><span>Supabase ของคุณ</span></p>
        <p className="flex items-start gap-1.5 pt-1 text-xs text-neutral-500"><ShieldCheck size={14} className="mt-0.5 flex-none" />PIN เก็บแบบเข้ารหัสทางเดียว ข้อมูลในเครื่องเก็บด้วย Android Keystore รูปและวิดีโอตกแต่งอยู่ในเครื่องนี้เท่านั้น</p>
      </div>
    </Card>
  );
}

/** ใช้บนคอมพิวเตอร์: ส่งลิงก์เว็บพร้อมที่อยู่ฐานข้อมูลให้ตัวเอง แล้วเข้าสู่ระบบด้วยบัญชีเดิม */
export function ComputerLink() {
  const { toast } = useUi();
  const [open, setOpen] = useState(false);
  const link = computerLink();
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์แล้ว', 'ok'); }
    catch { toast('คัดลอกไม่ได้ ลองกดแชร์แทน', 'err'); }
  };
  const share = async () => {
    try {
      if (isNative) { const { Share } = await import('@capacitor/share'); await Share.share({ title: 'MY FINANCE บนคอมพิวเตอร์', text: link }); }
      else if (navigator.share) await navigator.share({ title: 'MY FINANCE', url: link });
      else await copy();
    } catch { /* ผู้ใช้ปิดหน้าต่างแชร์ */ }
  };
  return (<>
    <button type="button" onClick={() => setOpen(true)} className="press flex w-full items-center gap-3 py-1.5 text-left">
      <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-300"><Monitor size={18} /></span>
      <span className="min-w-0 flex-1"><span className="block font-medium">ใช้บนคอมพิวเตอร์ (Mac/PC)</span><span className="block text-xs text-neutral-500">เปิดผ่านเบราว์เซอร์ ข้อมูลตรงกับในมือถือ</span></span>
    </button>
    <Sheet open={open} onClose={() => setOpen(false)} title="ใช้บนคอมพิวเตอร์">
      <div className="space-y-3 text-sm">
        <p>ส่งลิงก์นี้ให้ตัวเอง แล้วเปิดใน Chrome หรือ Safari บนคอมพิวเตอร์ หน้าเชื่อมต่อจะกรอกที่อยู่ฐานข้อมูลให้ จากนั้นเข้าสู่ระบบด้วยอีเมลและรหัสผ่านเดิม</p>
        <p className="rounded-2xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">ลิงก์นี้มีที่อยู่ฐานข้อมูลของคุณ แต่ไม่มีรหัสผ่าน ส่งให้ตัวเองเท่านั้น</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="soft" onClick={copy}><Copy size={16} />คัดลอกลิงก์</Button>
          <Button onClick={share}><Share2 size={16} />แชร์</Button>
        </div>
        <p className="text-xs text-neutral-500">ที่อยู่เว็บ: {WEB_URL}</p>
        <p className="text-xs text-neutral-500">บนเว็บ: สแกนนิ้วใช้ไม่ได้ ใช้ PIN แทน และรายการลงทุนกับรูปที่ตั้งไว้เก็บแยกในแต่ละเครื่อง ย้ายได้ด้วยไฟล์สำรองข้อมูล</p>
      </div>
    </Sheet>
  </>);
}
