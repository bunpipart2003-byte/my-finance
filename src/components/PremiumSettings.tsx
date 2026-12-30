import { useEffect, useState } from 'react';
import { Info, ShieldCheck } from 'lucide-react';
import { Card } from './ui';
import { Switch } from './MediaEditor';
import { useUi } from '../context/UiContext';
import { getScreenGuard, isNative, setScreenGuard } from '../lib/security';
import { thaiError } from '../lib/supabase';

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
