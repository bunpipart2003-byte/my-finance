import { useState, type FormEvent } from 'react';
import { Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { checkConfig, clearLinkedConfig, linkedConfig, normalizeUrl, saveConfig, testConfig, thaiError } from '../lib/supabase';
import { Button, ErrorText, Field, Input, Seg } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { MediaLayer } from '../components/Media';
import { useCharacter } from '../context/CharacterContext';

export function AuthPage() {
  const { signIn, signUp, resetPassword } = useAuth();
  const ch = useCharacter();
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null); setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('กรุณาใส่อีเมลให้ถูกต้อง');
    if (mode !== 'reset' && pw.length < 6) return setErr('รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร');
    if (mode === 'up' && pw !== pw2) return setErr('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email, pw);
      else if (mode === 'up') {
        const r = await signUp(email, pw, name);
        if (r.needConfirm) setMsg('สมัครสำเร็จ กรุณาเปิดอีเมลแล้วกดลิงก์ยืนยัน จากนั้นกลับมาเข้าสู่ระบบ');
      } else {
        await resetPassword(email);
        setMsg('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว');
      }
    } catch (e) {
      setErr(thaiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-900 px-5 py-10 text-white">
      <MediaLayer slot="auth" tone="dark" />
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Mascot mood="happy" view="front" size={128} spot="auth" />
          <h1 className="text-3xl font-bold tracking-wide">MY FINANCE</h1>
          <p className="text-neutral-400">{ch.front || ch.side ? `${ch.name} ยินดีต้อนรับ เข้าสู่ระบบเพื่อดูเงินของคุณ` : 'ระบบจัดการการเงินส่วนบุคคล'}</p>
        </div>
        {mode !== 'reset' && <Seg value={mode} onChange={(v) => { setMode(v); setErr(null); setMsg(null); }} options={[{ value: 'in', label: 'เข้าสู่ระบบ' }, { value: 'up', label: 'สมัครสมาชิก' }]} />}
        <form onSubmit={submit} className="space-y-4">
          {mode === 'up' && <Field label="ชื่อที่ใช้แสดง"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" /></Field>}
          <Field label="อีเมล"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          {mode !== 'reset' && <Field label="รหัสผ่าน"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></Field>}
          {mode === 'up' && <Field label="ยืนยันรหัสผ่าน"><Input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>}
          <ErrorText>{err}</ErrorText>
          {msg && <p className="rounded-xl bg-brand-900/60 px-3 py-2 text-sm text-brand-100">{msg}</p>}
          <Button type="submit" block loading={busy}>{mode === 'in' ? 'เข้าสู่ระบบ' : mode === 'up' ? 'สมัครสมาชิก' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่'}</Button>
        </form>
        <button className="mt-5 w-full text-center text-sm text-brand-300" onClick={() => { setMode(mode === 'reset' ? 'in' : 'reset'); setErr(null); setMsg(null); }}>
          {mode === 'reset' ? 'กลับไปหน้าเข้าสู่ระบบ' : 'ลืมรหัสผ่าน?'}
        </button>
      </div>
    </div>
  );
}

export function SetupNeeded() {
  const [linked] = useState(() => { const c = linkedConfig(); clearLinkedConfig(); return c && !checkConfig(c.url, c.key) ? c : null; });
  const [url, setUrl] = useState(linked?.url ?? ''), [key, setKey] = useState(linked?.key ?? '');
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const host = (() => { try { return new URL(normalizeUrl(url) ?? '').host; } catch { return ''; } })();
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    const fixed = normalizeUrl(url);
    if (fixed && fixed !== url) setUrl(fixed);
    const bad = checkConfig(url, key);
    if (bad) return setErr(bad);
    setBusy(true);
    try {
      await testConfig(url, key);
      saveConfig(url, key);
    } catch (e) {
      setErr(thaiError(e));
      setBusy(false);
    }
  }
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-900 px-5 py-10 text-white">
      <MediaLayer slot="auth" tone="dark" />
      <div className="relative z-10 w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="grid h-16 w-16 place-items-center rounded-3xl bg-brand-600"><Wallet size={32} /></div>
          <h1 className="text-2xl font-bold">เชื่อมฐานข้อมูล Supabase</h1>
          <p className="text-sm text-neutral-400">ทำครั้งเดียว คัดลอกสองค่านี้จาก Supabase เมนู Project Settings แล้วเลือก API หรือ API Keys</p>
        </div>
        {linked && host && <p className="mb-4 rounded-2xl bg-brand-500/15 p-3 text-sm text-brand-100 ring-1 ring-brand-400/30">กรอกให้จากลิงก์แล้ว จะเชื่อมกับฐานข้อมูล <b className="break-all">{host}</b> ถ้าเป็นของคุณ กดเชื่อมต่อได้เลย ถ้าไม่รู้จัก อย่ากด</p>}
        <form onSubmit={submit} className="space-y-4">
          <Field label="Project URL"><Input value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => { const n = normalizeUrl(url); if (n) setUrl(n); }} onPaste={(e) => { const n = normalizeUrl(e.clipboardData.getData("text")); if (n) { e.preventDefault(); setUrl(n); } }} inputMode="url" placeholder="https://xxxx.supabase.co" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></Field>
          <Field label="anon public key หรือ publishable key"><Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="eyJ... หรือ sb_publishable_..." autoCapitalize="off" autoCorrect="off" spellCheck={false} /></Field>
          <p className="text-xs text-neutral-500">ห้ามใส่ service_role key หรือ secret key</p>
          <ErrorText>{err}</ErrorText>
          <Button type="submit" block loading={busy}>เชื่อมต่อ</Button>
        </form>
      </div>
    </div>
  );
}
