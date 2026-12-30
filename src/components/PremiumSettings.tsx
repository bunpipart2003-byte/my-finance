import { useEffect, useState } from 'react';
import { Cloud, CloudDownload, Info, MessageCircle, Send, ShieldCheck, Trash2 } from 'lucide-react';
import { Button, Card } from './ui';
import { Switch } from './MediaEditor';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { getScreenGuard, isNative, setScreenGuard } from '../lib/security';
import { deleteCloud, downloadCloud, listCloud, uploadCloud, type CloudFile } from '../services/cloudBackup';
import { restoreBackup } from '../services/backup';
import { getLinePrefs, saveLinePrefs, sendLine, type LineKind } from '../lib/line';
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

/** สำรองข้อมูลขึ้นคลาวด์ (Supabase Storage ของคุณ) และกู้คืน */
export function CloudBackup() {
  const { user } = useAuth();
  const { data, reload } = useData();
  const { toast } = useUi();
  const [files, setFiles] = useState<CloudFile[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = async () => { if (!user) return; try { setFiles(await listCloud(user.id)); setErr(null); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); setFiles([]); } };
  useEffect(() => { void load(); }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return null;
  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300"><Cloud size={18} /></span>สำรองข้อมูลบนคลาวด์</h2>
      <p className="mb-3 text-xs text-neutral-500">เก็บไฟล์สำรองไว้ใน Supabase ของคุณ เฉพาะบัญชีนี้เปิดได้ เก็บล่าสุด 10 ไฟล์ (ไม่รวมรูปใบเสร็จ)</p>
      <Button block loading={busy === 'up'} onClick={async () => { setBusy('up'); try { await uploadCloud(user.id, data); toast('สำรองขึ้นคลาวด์แล้ว'); await load(); } catch (e) { toast(e instanceof Error ? e.message : 'สำรองไม่สำเร็จ', 'err'); } finally { setBusy(null); } }}><Cloud size={17} />สำรองตอนนี้</Button>
      {err && <p className="mt-2 text-sm text-rose-500">{err}</p>}
      {files && files.length > 0 && (
        <div className="mt-3 divide-y divide-black/5 dark:divide-white/10">
          {files.map((f) => (
            <div key={f.name} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 text-sm">{f.at ? new Date(f.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : f.name}<span className="block text-xs text-neutral-500">{Math.max(1, Math.round(f.size / 1024))} KB</span></span>
              <Button variant="soft" className="h-9 px-3 text-sm" loading={busy === f.name} onClick={async () => {
                if (!window.confirm('กู้คืนจากไฟล์นี้? รายการที่มีอยู่แล้วจะไม่ถูกลบหรือซ้ำ')) return;
                setBusy(f.name);
                try { const n = await restoreBackup(await downloadCloud(user.id, f.name), data, user.id); await reload(); toast(`กู้คืนแล้ว เพิ่ม ${n} รายการ`); } catch (e) { toast(thaiError(e), 'err'); } finally { setBusy(null); }
              }}><CloudDownload size={15} />กู้คืน</Button>
              <button className="grid h-9 w-9 place-items-center rounded-full text-neutral-400" aria-label="ลบไฟล์สำรองนี้" onClick={async () => { if (!window.confirm('ลบไฟล์สำรองนี้?')) return; try { await deleteCloud(user.id, f.name); await load(); toast('ลบไฟล์สำรองแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      )}
      {files && files.length === 0 && !err && <p className="mt-2 text-center text-sm text-neutral-500">ยังไม่มีไฟล์สำรองบนคลาวด์</p>}
    </Card>
  );
}

const KINDS: { k: LineKind; label: string }[] = [
  { k: 'tx', label: 'เงินเข้าและเงินออกที่บันทึก' }, { k: 'bill', label: 'บิลใกล้ถึงกำหนด' }, { k: 'debt', label: 'หนี้ใกล้ถึงกำหนด' },
  { k: 'budget', label: 'งบใกล้หมดหรือเกินงบ' }, { k: 'goal', label: 'เป้าหมายออมใกล้ครบกำหนด' },
];
/** แจ้งเตือนเข้า LINE ผ่าน LINE Official Account ของคุณเอง (ฟรีตามโควตาของ LINE) */
export function LineSettings() {
  const { toast } = useUi();
  const [p, setP] = useState(getLinePrefs());
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const save = (n: typeof p) => { setP(n); saveLinePrefs(n); };
  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-semibold"><span className="text-emerald-500"><MessageCircle size={18} /></span>แจ้งเตือนเข้า LINE</h2>
      <p className="mb-2 text-xs text-neutral-500">ส่งผ่าน LINE Official Account ของคุณเอง แพ็กเกจฟรีส่งได้ประมาณ 300 ข้อความต่อเดือน รหัสของ LINE เก็บใน Supabase ไม่อยู่ในแอป</p>
      <Row title="เปิดแจ้งเตือนเข้า LINE"><Switch on={p.on} label="เปิดแจ้งเตือนเข้า LINE" onChange={(on) => save({ ...p, on })} /></Row>
      {p.on && <div className="mt-1 space-y-0.5 border-t border-black/5 pt-2 dark:border-white/10">{KINDS.map(({ k, label }) => <Row key={k} title={label}><Switch on={p.kinds[k]} label={label} onChange={(v) => save({ ...p, kinds: { ...p.kinds, [k]: v } })} /></Row>)}</div>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="soft" loading={busy} onClick={async () => { setBusy(true); try { await sendLine('MY FINANCE: ทดสอบการแจ้งเตือนเข้า LINE สำเร็จ'); toast('ส่งข้อความทดสอบเข้า LINE แล้ว'); } catch (e) { toast(e instanceof Error ? e.message : 'ส่งไม่สำเร็จ', 'err'); } finally { setBusy(false); } }}><Send size={16} />ส่งข้อความทดสอบ</Button>
        <Button variant="ghost" onClick={() => setHelp((h) => !h)}>{help ? 'ซ่อนวิธีตั้งค่า' : 'วิธีตั้งค่า'}</Button>
      </div>
      {help && (
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-neutral-600 dark:text-neutral-300">
          <li>สร้าง LINE Official Account ฟรี แล้วเปิดใช้ Messaging API ใน LINE Developers Console</li>
          <li>ในหน้า Messaging API ของ channel กดออก Channel access token (long-lived) และในหน้า Basic settings คัดลอก Your user ID</li>
          <li>เพิ่มบัญชี LINE OA นั้นเป็นเพื่อนในแอป LINE ของคุณ</li>
          <li>ใน Supabase ไปที่ Edge Functions ติดตั้งฟังก์ชัน line-push จากไฟล์ที่ให้ไว้</li>
          <li>ใน Edge Functions &gt; Secrets ใส่ LINE_CHANNEL_ACCESS_TOKEN, LINE_TO_USER_ID และ LINE_OWNER_EMAIL (อีเมลที่ใช้ล็อกอินแอปนี้)</li>
          <li>กลับมากด "ส่งข้อความทดสอบ" ห้ามส่งรหัสเหล่านี้ในแชตหรือให้ใคร</li>
        </ol>
      )}
    </Card>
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
