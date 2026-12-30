import { useEffect, useState } from 'react';
import { Fingerprint, ScanFace, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Sheet } from './ui';
import { Mascot, type Mood } from './Mascot';
import { PinDots, PinPad } from './PinPad';
import { hashPin, PIN_LENGTH, verifyPin } from '../lib/pin';
import { applyPrivacy, getPrivacy, isNative, setPrivacyPref, AUTOLOCK_OPTIONS, bioEnabled, biometricSupport, clearFails, disableBiometric, enableBiometric, getAutoLock, recordFail, setAutoLock } from '../lib/security';
import { clsx } from '../lib/format';
import { thaiError } from '../lib/supabase';

type Mode = 'set' | 'change' | 'off';

/** ตั้งค่าล็อก: PIN สแกนนิ้ว/ใบหน้า และเวลาล็อกอัตโนมัติ */
export function LockSettings() {
  const { user } = useAuth();
  const { data } = useData();
  const { toast } = useUi();
  const has = !!data.profile?.pin_hash;
  const [mode, setMode] = useState<Mode | null>(null);
  const [bio, setBio] = useState(false);
  const [sup, setSup] = useState<{ ready: boolean; reason?: string } | null>(null);
  const [auto, setAuto] = useState(0);
  const [busy, setBusy] = useState(false);
  const [priv, setPriv] = useState(true);
  const uid = user?.id ?? '';

  useEffect(() => {
    if (!uid) return;
    void getPrivacy().then(setPriv);
    void bioEnabled(uid).then(setBio);
    void biometricSupport().then(setSup);
    void getAutoLock().then(setAuto);
  }, [uid, has]);

  async function toggleBio() {
    setBusy(true);
    try {
      if (bio) { await disableBiometric(uid); setBio(false); toast('ปิดการสแกนแล้ว'); }
      else { await enableBiometric(uid, user?.email ?? ''); setBio(true); toast('เปิดใช้สแกนนิ้ว/ใบหน้าแล้ว'); }
    } catch (e) { toast(e instanceof Error ? e.message : thaiError(e), 'err'); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4 border-t border-black/5 pt-4 dark:border-white/5">
      <div className="flex items-center justify-between gap-3">
        <div><p className="font-medium">รหัส PIN 6 หลัก</p><p className="text-xs text-neutral-500">{has ? 'เปิดอยู่ ต้องใส่ PIN ทุกครั้งที่เปิดแอป' : 'ยังไม่ได้ตั้ง'}</p></div>
        <Button variant="soft" onClick={() => setMode(has ? 'change' : 'set')}>{has ? 'เปลี่ยน PIN' : 'ตั้ง PIN'}</Button>
      </div>

      {has && (
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10"><Fingerprint size={20} /></span>
              <div><p className="font-medium">สแกนนิ้วหรือใบหน้า</p><p className="text-xs text-neutral-500">{sup && !sup.ready ? sup.reason : 'ใช้ระบบของเครื่อง แอปไม่เก็บลายนิ้วมือหรือใบหน้า'}</p></div>
            </div>
            <button role="switch" aria-checked={bio} disabled={busy || (!bio && !sup?.ready)} onClick={toggleBio}
              className={clsx('relative h-7 w-12 flex-none rounded-full transition disabled:opacity-40', bio ? 'bg-brand-500' : 'bg-black/15 dark:bg-white/15')} aria-label="สแกนนิ้วหรือใบหน้า">
              <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', bio ? 'left-6' : 'left-1')} />
            </button>
          </div>

          <div>
            <p className="mb-2 font-medium">ล็อกอัตโนมัติเมื่อออกจากแอป</p>
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/5">
              {AUTOLOCK_OPTIONS.map((o) => (
                <button key={o.value} onClick={async () => { await setAutoLock(o.value); setAuto(o.value); }} aria-pressed={auto === o.value}
                  className={clsx('h-10 rounded-xl text-sm font-semibold transition', auto === o.value ? 'bg-white text-brand-700 shadow-sm dark:bg-ink-700 dark:text-brand-300' : 'text-neutral-500')}>{o.label}</button>
              ))}
            </div>
          </div>

          {isNative && (
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-medium">ซ่อนหน้าจอในแอปล่าสุด</p><p className="text-xs text-neutral-500">เปิดไว้จะจับภาพหน้าจอแอปนี้ไม่ได้ ปิดชั่วคราวได้ถ้าต้องการแคปหน้าจอ</p></div>
              <button role="switch" aria-checked={priv} onClick={async () => { const v = !priv; await setPrivacyPref(v); setPriv(v); await applyPrivacy(true); }}
                className={clsx('relative h-7 w-12 flex-none rounded-full transition', priv ? 'bg-brand-500' : 'bg-black/15 dark:bg-white/15')} aria-label="ซ่อนหน้าจอในแอปล่าสุด">
                <span className={clsx('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', priv ? 'left-6' : 'left-1')} />
              </button>
            </div>
          )}

          <button onClick={() => setMode('off')} className="text-sm font-medium text-rose-600">ปิดการใช้ PIN</button>
        </>
      )}
      <PinFlow mode={mode} onClose={() => setMode(null)} onBioOff={() => setBio(false)} />
    </div>
  );
}

/** ขั้นตอนตั้ง/เปลี่ยน/ปิด PIN ด้วยแป้นตัวเลข: ใส่ PIN เดิม (ถ้ามี) → PIN ใหม่ → ยืนยันอีกครั้ง */
function PinFlow({ mode, onClose, onBioOff }: { mode: Mode | null; onClose: () => void; onBioOff: () => void }) {
  const { user } = useAuth();
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const [step, setStep] = useState<'cur' | 'new' | 'confirm'>('new');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(false);
  const [mood, setMood] = useState<Mood>('calm');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!mode) return;
    setStep(mode === 'set' ? 'new' : 'cur'); setPin(''); setFirst(''); setMsg(''); setMood('calm');
  }, [mode]);
  if (!user) return null;
  const uid = user.id;

  const bad = (m: string) => { setMsg(m); setPin(''); setMood('worried'); setShake(true); setTimeout(() => setShake(false), 450); };

  async function full(p: string) {
    setBusy(true);
    try {
      if (step === 'cur') {
        const r = await verifyPin(p, uid, data.profile?.pin_hash ?? '');
        if (!r.ok) { const s = await recordFail(uid); return bad(s.until > Date.now() ? 'ใส่ผิดหลายครั้ง ลองใหม่ภายหลังที่หน้าล็อก' : 'PIN เดิมไม่ถูกต้อง'); }
        await clearFails(uid);
        if (mode === 'off') {
          await saveProfile({ pin_hash: null }); await disableBiometric(uid); onBioOff();
          toast('ปิดการใช้ PIN แล้ว'); return onClose();
        }
        setStep('new'); setPin(''); setMsg(''); setMood('calm');
      } else if (step === 'new') {
        if (/^(\d)\1{5}$/.test(p) || '0123456789'.includes(p) || '9876543210'.includes(p)) return bad('PIN นี้เดาง่ายเกินไป ลองตัวเลขอื่น');
        setFirst(p); setStep('confirm'); setPin(''); setMsg(''); setMood('encourage');
      } else {
        if (p !== first) { setStep('new'); setFirst(''); return bad('PIN สองครั้งไม่ตรงกัน เริ่มตั้งใหม่'); }
        await saveProfile({ pin_hash: await hashPin(p, uid) });
        await clearFails(uid);
        setMood('cheer');
        toast(mode === 'set' ? 'ตั้ง PIN แล้ว' : 'เปลี่ยน PIN แล้ว');
        setTimeout(onClose, 400);
      }
    } catch (e) { bad(thaiError(e)); } finally { setBusy(false); }
  }

  function press(d: string) {
    if (busy) return;
    setMsg('');
    const p = (pin + d).slice(0, PIN_LENGTH);
    setPin(p);
    if (p.length === PIN_LENGTH) void full(p);
  }

  const title = mode === 'off' ? 'ปิดการใช้ PIN' : mode === 'change' ? 'เปลี่ยน PIN' : 'ตั้ง PIN';
  const label = step === 'cur' ? 'ใส่ PIN ปัจจุบัน' : step === 'new' ? 'ตั้ง PIN ใหม่ 6 หลัก' : 'ใส่ PIN ใหม่อีกครั้งเพื่อยืนยัน';
  return (
    <Sheet open={!!mode} onClose={onClose} title={title}>
      <div className="flex flex-col items-center gap-3 pb-2">
        <Mascot mood={mood} size={72} />
        <p className="font-medium">{label}</p>
        <PinDots len={pin.length} shake={shake} />
        <p className="min-h-[20px] text-center text-sm text-rose-600" aria-live="polite">{msg}</p>
        <PinPad onDigit={press} onDelete={() => setPin((x) => x.slice(0, -1))} disabled={busy} extra={<ShieldCheck size={22} className="text-neutral-300" />} />
        <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500"><ScanFace size={14} />PIN ถูกเก็บแบบเข้ารหัสทางเดียว ไม่มีใครอ่านตัวเลขจริงได้</p>
      </div>
    </Sheet>
  );
}
