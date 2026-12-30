import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint, KeyRound, Lock, LogOut } from 'lucide-react';
import { useMedia } from '../context/MediaContext';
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
  const lockMedia = useMedia().active('lock');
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
    <button type="button" onClick={tryBio} disabled={!!wait} className="mx-auto grid h-[74px] w-[74px] place-items-center rounded-full text-white/90 transition active:scale-90 active:bg-white/20 disabled:opacity-40" aria-label="ปลดล็อกด้วยลายนิ้วมือหรือใบหน้า">
      <Fingerprint size={32} strokeWidth={1.6} />
    </button>
  ) : null;
  const who = data.profile?.display_name?.trim();

  return (
    <div className="fixed inset-0 z-[80] flex flex-col overflow-hidden text-white" style={{ background: 'radial-gradient(120% 80% at 50% 0%, rgb(var(--b-800)) 0%, rgb(var(--b-950)) 55%, rgb(var(--i-950)) 100%)' }}>
      {lockMedia ? <MediaLayer slot="lock" tone="dark" /> : (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <span className="absolute -right-1/3 -top-1/4 h-[60vh] w-[60vh] animate-aurora rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgb(var(--b-400) / .35), transparent 65%)' }} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/45" aria-hidden="true" />
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-6 pt-[max(2rem,env(safe-area-inset-top))]">
        <span className="grid h-14 w-14 animate-intro place-items-center rounded-2xl border border-white/20 bg-white/10 shadow-[0_12px_40px_-12px_rgb(var(--b-400)/.8)] backdrop-blur-md"><Lock size={24} strokeWidth={1.8} /></span>
        <p className="mt-1 text-[11px] font-semibold tracking-[.32em] text-white/60">MY FINANCE</p>
        <h1 className="max-w-full break-words text-center font-round text-[22px] font-semibold">{forced ? 'ยืนยันตัวตนอีกครั้ง' : who ? `ยินดีต้อนรับกลับ ${who}` : 'ยินดีต้อนรับกลับ'}</h1>
        {!forced && <p className="-mt-1 text-sm text-white/70">ใส่ PIN {PIN_LENGTH} หลักเพื่อเข้าใช้งาน</p>}
        {!forced && <div className="mt-4"><PinDots len={pin.length} shake={shake} tone="glass" /></div>}
        <p className="min-h-[20px] text-center text-sm text-rose-200" aria-live="polite">{wait ? `ลองใหม่ได้ใน ${fmtWait(wait)}` : msg}</p>
      </div>
      <div className="relative z-10 px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        {forced ? (
          <div className="mx-auto max-w-[320px] space-y-3 rounded-3xl border border-white/15 bg-white/10 p-5 text-center backdrop-blur-md">
            <p className="text-sm text-white/85">เพื่อความปลอดภัย ใส่รหัสผ่านบัญชีเพื่อปลดล็อกและตั้ง PIN ใหม่ ข้อมูลการเงินไม่ถูกแตะ</p>
            <Button block onClick={() => setForgot(true)}><KeyRound size={18} />ใช้รหัสผ่านบัญชี</Button>
          </div>
        ) : (
          <PinPad variant="glass" onDigit={press} onDelete={() => setPin((x) => x.slice(0, -1))} extra={bioBtn} disabled={!!wait || checking} />
        )}
        <div className="mx-auto mt-5 flex max-w-[300px] justify-between text-sm">
          <button onClick={() => setForgot(true)} className="py-2 font-medium text-white/85">ลืม PIN?</button>
          <button onClick={() => signOut()} className="flex items-center gap-1.5 py-2 text-white/60"><LogOut size={15} />ออกจากระบบ</button>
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
