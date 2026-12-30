import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint, KeyRound, Lock, LogOut, ScanFace } from 'lucide-react';
type Mood = 'calm' | 'sleepy' | 'worried' | 'happy' | 'cheer' | 'encourage';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { MediaLayer } from '../components/Media';
import { PinDots, PinPad } from '../components/PinPad';
import { Button, ErrorText, Field, Input, Sheet } from '../components/ui';
import { hashPin, PIN_LENGTH, verifyPin } from '../lib/pin';
import { bioEnabled, clearFails, disableBiometric, getLockState, MAX_FAILS, recordFail, unlockBiometric, type LockState } from '../lib/security';
import { supabase, thaiError } from '../lib/supabase';
import { success, tap, warn } from '../lib/haptics';

const fmtWait = (s: number) => (s >= 60 ? `${Math.ceil(s / 60)} นาที` : `${s} วินาที`);

export function LockScreen({ onUnlock, autoBio = true }: { onUnlock: () => void; autoBio?: boolean }) {
  const { user, signOut } = useAuth();
  const { data, saveProfile } = useData();
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [mood, setMood] = useState<Mood>('calm');
  const [shake, setShake] = useState(false);
  const [state, setState] = useState<LockState>({ fails: 0, until: 0 });
  const [now, setNow] = useState(Date.now());
  const [bio, setBio] = useState(false);
  const [checking, setChecking] = useState(false);
  const [forgot, setForgot] = useState(false);
  const tried = useRef(false);
  const uid = user?.id ?? '';
  const wait = Math.max(0, Math.ceil((state.until - now) / 1000));
  const forced = state.fails >= MAX_FAILS;

  const done = useCallback(async () => {
    await clearFails(uid);
    success();
    setMood('cheer');
    setTimeout(onUnlock, 350);
  }, [uid, onUnlock]);

  const tryBio = useCallback(async () => {
    if (!uid) return;
    try { if (await unlockBiometric(uid)) await done(); } catch { /* ใช้ PIN แทน */ }
  }, [uid, done]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const s = await getLockState(uid);
      setState(s);
      const on = await bioEnabled(uid);
      setBio(on);
    })();
  }, [uid]);
  // เปิดการสแกนให้อัตโนมัติครั้งเดียว หลังหน้าเปิดแอปหายไปแล้ว
  useEffect(() => {
    if (bio && autoBio && !tried.current && state.fails < MAX_FAILS && state.until <= Date.now()) { tried.current = true; void tryBio(); }
  }, [bio, autoBio, state, tryBio]);

  useEffect(() => {
    if (!wait) { if (mood === 'sleepy') setMood('calm'); return; }
    setMood('sleepy');
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [wait, mood]);

  async function check(p: string) {
    if (!user || !data.profile?.pin_hash) return;
    setChecking(true);
    const r = await verifyPin(p, user.id, data.profile.pin_hash);
    setChecking(false);
    if (r.ok) {
      if (r.upgrade) saveProfile({ pin_hash: await hashPin(p, user.id) }).catch(() => {});
      return done();
    }
    const s = await recordFail(uid);
    setState(s); setNow(Date.now()); setPin('');
    setShake(true); setTimeout(() => setShake(false), 450);
    warn();
    setMood('worried');
    const left = Math.max(0, 4 - s.fails);
    setMsg(s.fails >= MAX_FAILS ? 'ใส่ผิดครบ 10 ครั้ง ต้องยืนยันด้วยรหัสผ่านบัญชี'
      : s.until > Date.now() ? 'ใส่ผิดหลายครั้ง ต้องรอก่อนลองใหม่'
      : left ? `PIN ไม่ถูกต้อง ลองได้อีก ${left} ครั้งก่อนต้องรอ` : 'PIN ไม่ถูกต้อง');
  }

  function press(d: string) {
    if (wait || forced || checking) return;
    setMsg('');
    if (mood === 'worried') setMood('calm');
    tap();
    const p = (pin + d).slice(0, PIN_LENGTH);
    setPin(p);
    if (p.length === PIN_LENGTH) void check(p);
  }

  const bioBtn = bio && !forced ? (
    <button type="button" onClick={tryBio} disabled={!!wait} className="grid h-[68px] w-full place-items-center rounded-[22px] text-brand-600 transition active:scale-95 disabled:opacity-40 dark:text-brand-300" aria-label="ปลดล็อกด้วยลายนิ้วมือหรือใบหน้า">
      <span className="flex items-center gap-0.5"><Fingerprint size={28} /><ScanFace size={22} className="opacity-70" /></span>
    </button>
  ) : null;

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-brand-900 text-white">
      <MediaLayer slot="lock" tone="dark" />
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <span className="grid h-16 w-16 place-items-center rounded-3xl border border-white/15 bg-white/10 backdrop-blur"><Lock size={28} /></span>
        <h1 className="text-center font-round text-xl font-semibold">{forced ? 'ยืนยันตัวตนอีกครั้ง' : 'ใส่ PIN เพื่อเข้าใช้งาน'}</h1>
        {!forced && <PinDots len={pin.length} shake={shake} tone="dark" />}
        <p className="min-h-[20px] text-center text-sm text-brand-100" aria-live="polite">{wait ? `ลองใหม่ได้ใน ${fmtWait(wait)}` : msg}</p>
      </div>
      <div className="relative z-10 rounded-t-[36px] bg-cream-100 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 text-neutral-800 dark:bg-ink-900 dark:text-white">
        {forced ? (
          <div className="mx-auto max-w-[320px] space-y-3 py-4 text-center">
            <p className="text-sm text-neutral-600 dark:text-neutral-300">เพื่อความปลอดภัย ใส่รหัสผ่านบัญชีเพื่อปลดล็อกและตั้ง PIN ใหม่ ข้อมูลการเงินยังอยู่ครบ</p>
            <Button block onClick={() => setForgot(true)}><KeyRound size={18} />ใช้รหัสผ่านบัญชี</Button>
          </div>
        ) : (
          <PinPad onDigit={press} onDelete={() => setPin((x) => x.slice(0, -1))} extra={bioBtn} disabled={!!wait || checking} />
        )}
        <div className="mx-auto mt-4 flex max-w-[320px] justify-between text-sm">
          <button onClick={() => setForgot(true)} className="py-2 font-medium text-brand-700 dark:text-brand-300">ลืม PIN?</button>
          <button onClick={() => signOut()} className="flex items-center gap-1 py-2 text-neutral-500"><LogOut size={15} />ออกจากระบบ</button>
        </div>
      </div>
      <Recover open={forgot} onClose={() => setForgot(false)} onDone={async () => {
        await saveProfile({ pin_hash: null });
        await disableBiometric(uid);
        await clearFails(uid);
        onUnlock();
      }} email={user?.email ?? ''} />
    </div>
  );
}

/** กู้คืนเมื่อลืม PIN: ยืนยันด้วยรหัสผ่านบัญชี Supabase แล้วล้าง PIN (ไม่แตะข้อมูลการเงิน) */
function Recover({ open, onClose, onDone, email }: { open: boolean; onClose: () => void; onDone: () => Promise<void>; email: string }) {
  const { toast } = useUi();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setPw(''); setErr(null); } }, [open]);
  async function go() {
    if (!pw) return setErr('กรุณาใส่รหัสผ่าน');
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      await onDone();
      toast('ปลดล็อกแล้ว ตั้ง PIN ใหม่ได้ในตั้งค่า > ความปลอดภัย');
    } catch (e) { setErr(thaiError(e)); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="ลืม PIN" top>
      <div className="space-y-4 text-neutral-800 dark:text-white">
        <p className="text-sm text-neutral-500">ใส่รหัสผ่านของบัญชี {email} ระบบจะล้าง PIN และการสแกนนิ้ว แล้วให้คุณตั้งใหม่ ข้อมูลการเงินไม่ถูกลบ</p>
        <Field label="รหัสผ่านบัญชี"><Input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} /></Field>
        <ErrorText>{err}</ErrorText>
        <Button block loading={busy} onClick={go}>ยืนยัน</Button>
        <p className="text-xs text-neutral-500">ลืมรหัสผ่านบัญชีด้วย ให้ออกจากระบบ แล้วใช้ "ลืมรหัสผ่าน" ที่หน้าเข้าสู่ระบบ</p>
      </div>
    </Sheet>
  );
}
