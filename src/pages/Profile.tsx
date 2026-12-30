import { investTotals, loadHoldings } from '../lib/investments';
import { MediaLayer } from '../components/Media';
import { useMedia } from '../context/MediaContext';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, Camera, ChevronRight, Flame, KeyRound, LogOut, Mail, Pencil, Settings as Gear, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, ErrorText, Field, Input, Money, PageHeader, Select, Sheet } from '../components/ui';
import { Avatar } from '../components/Avatar';
import { XpBar } from '../components/GameBits';
import { cashBalance, debtStats, savingsTotal } from '../lib/calc';
import { fmtDate } from '../lib/format';
import { supabase, thaiError } from '../lib/supabase';
import { useGameState } from '../lib/useGame';
import { removeAvatar, uploadAvatar } from '../services/receipts';

/** หน้าโปรไฟล์: ข้อมูลบัญชี ภาพรวมการเงิน ความสำเร็จ และการจัดการบัญชี */
export function Profile() {
  const { user, signOut } = useAuth();
  const { data, saveProfile } = useData();
  const { toast } = useUi();
  const g = useGameState();
  const p = data.profile;
  const [ver, setVer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [pw, setPw] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const s = useMemo(() => {
    const debtLeft = data.debts.reduce((a, d) => a + debtStats(d, data.debtPayments).remaining, 0);
    const debtPaid = data.debts.reduce((a, d) => a + debtStats(d, data.debtPayments).principalPaid, 0);
    const cash = cashBalance(data), saved = savingsTotal(data.savingsGoals, data.savingsTx);
    const days = new Set(data.transactions.map((t) => t.occurred_at.slice(0, 10))).size;
    const closed = data.debts.filter((d) => debtStats(d, data.debtPayments).remaining <= 0).length;
    return { debtLeft, debtPaid, cash, saved, net: cash + saved - debtLeft, days, closed };
  }, [data]);

  async function pick(f: File | undefined) {
    if (!f || !user) return;
    setBusy(true);
    try { await uploadAvatar(user.id, f); setVer((v) => v + 1); toast('เปลี่ยนรูปโปรไฟล์แล้ว'); } catch (e) { toast(thaiError(e), 'err'); } finally { setBusy(false); }
  }

  const media = useMedia();
  const inv = investTotals(loadHoldings(user?.id));
  const row = 'flex items-center gap-3 rounded-2xl py-2.5';
  return (
    <div className="space-y-4">
      <PageHeader title="โปรไฟล์" back />
      <Card className="overflow-hidden text-center">
        {media.active('profile_cover') && <div className="relative -mx-4 -mt-4 mb-[-52px] h-36"><MediaLayer slot="profile_cover" tone="dark" /></div>}
        <div className="relative z-10 mx-auto w-fit">
          <Avatar size={104} version={ver} />
          <button onClick={() => file.current?.click()} disabled={busy} className="chunky absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-brand-500 text-white" aria-label="เปลี่ยนรูปโปรไฟล์"><Camera size={18} /></button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <p className="mt-3 font-round text-2xl font-semibold">{p?.display_name || 'ผู้ใช้ MY FINANCE'}</p>
        <p className="text-sm text-neutral-500">{user?.email}</p>
        <div className="mt-3 flex justify-center gap-2">
          <Button variant="soft" className="h-10 px-4 text-sm" onClick={() => setEdit(true)}><Pencil size={15} />แก้ไขข้อมูล</Button>
          <Button variant="ghost" className="h-10 px-4 text-sm" disabled={busy} onClick={async () => { if (!user) return; setBusy(true); try { await removeAvatar(user.id); setVer((v) => v + 1); toast('ลบรูปแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } finally { setBusy(false); } }}><Trash2 size={15} />ลบรูป</Button>
        </div>
      </Card>

      <Card>
        <Link to="/rewards" className="flex items-center gap-3">
          <span className="grid h-11 min-w-11 place-items-center rounded-2xl bg-brand-500 px-2 font-game text-lg font-black text-white">{g.level.level}</span>
          <div className="min-w-0 flex-1"><p className="font-semibold">{g.level.title}</p><div className="mt-1.5"><XpBar pct={g.level.pct} /></div><p className="mt-1 text-xs text-neutral-500">{g.level.into}/{g.level.need} XP · รวม {g.xp} XP</p></div>
          <ChevronRight size={18} className="text-neutral-400" />
        </Link>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Mini icon={<Flame size={18} className="text-amber-500" />} v={`${g.streak.current}`} l="สตรีก (วัน)" />
          <Mini icon={<Award size={18} className="text-violet-500" />} v={`${g.badges.filter((b) => b.unlocked).length}/${g.badges.length}`} l="เหรียญ" />
          <Mini icon={<Calendar size={18} className="text-sky-500" />} v={`${s.days}`} l="วันที่จดรายการ" />
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">ภาพรวมการเงิน</h2>
        <div className="rounded-2xl bg-brand-50 p-3 dark:bg-brand-500/10">
          <p className="text-xs text-brand-800 dark:text-brand-200">ความมั่งคั่งสุทธิ (เงินคงเหลือ + เงินออม − หนี้คงเหลือ)</p>
          <p className={`font-game text-2xl font-black ${s.net < 0 ? 'text-rose-600' : 'text-brand-700 dark:text-brand-300'}`}><Money value={s.net} animate /> ฿</p>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <Info k="เงินคงเหลือ" v={<Money value={s.cash} />} />
          <Info k="เงินออมสะสม" v={<Money value={s.saved} />} />
          <Info k="หนี้คงเหลือ" v={<Money value={s.debtLeft} />} />
          <Info k="ปลดหนี้ไปแล้ว" v={<Money value={s.debtPaid} />} />
          {inv.value > 0 && <Info k="การลงทุน (กรอกเอง)" v={<Money value={inv.value} />} />}
          {inv.value > 0 && <Info k="สุทธิรวมการลงทุน" v={<Money value={s.net + inv.value} />} />}
          <Info k="รายการทั้งหมด" v={`${data.transactions.length} รายการ`} />
          <Info k="ปิดหนี้แล้ว" v={`${s.closed} จาก ${data.debts.length} ก้อน`} />
        </dl>
        <Link to="/summary" className="mt-3 flex items-center justify-between rounded-2xl bg-cream-100 px-3 py-2.5 text-sm font-medium dark:bg-ink-700">ดูสรุปประจำเดือน<ChevronRight size={16} /></Link>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold">บัญชี</h2>
        <div className={row}><Mail size={18} className="text-neutral-500" /><span className="flex-1">อีเมล</span><span className="truncate text-sm text-neutral-500">{user?.email}</span></div>
        <div className={row}><Calendar size={18} className="text-neutral-500" /><span className="flex-1">เป็นสมาชิกตั้งแต่</span><span className="text-sm text-neutral-500">{p?.created_at ? fmtDate(p.created_at) : '-'}</span></div>
        <div className={row}><Wallet size={18} className="text-neutral-500" /><span className="flex-1">วันเงินเดือนเข้า</span><span className="text-sm text-neutral-500">{p?.salary_day ? `วันที่ ${p.salary_day}` : 'ยังไม่ตั้ง'}</span></div>
        <button onClick={() => setPw(true)} className={`${row} w-full text-left`}><KeyRound size={18} className="text-neutral-500" /><span className="flex-1">เปลี่ยนรหัสผ่านบัญชี</span><ChevronRight size={18} className="text-neutral-400" /></button>
        <Link to="/settings" className={row}><ShieldCheck size={18} className="text-neutral-500" /><span className="flex-1">PIN สแกนนิ้ว และความปลอดภัย</span><ChevronRight size={18} className="text-neutral-400" /></Link>
        <Link to="/settings" className={row}><Gear size={18} className="text-neutral-500" /><span className="flex-1">ตั้งค่า สำรองข้อมูล และหมวดหมู่</span><ChevronRight size={18} className="text-neutral-400" /></Link>
        <button onClick={() => signOut()} className={`${row} w-full text-left text-rose-600`}><LogOut size={18} /><span className="flex-1">ออกจากระบบ</span></button>
      </Card>
      <p className="px-1 text-xs text-neutral-500">ถ้าต้องการลบบัญชีและข้อมูลทั้งหมด ทำได้ที่ Supabase &gt; Authentication &gt; Users ข้อมูลการเงินจะถูกลบตามไปด้วย ควรสำรองข้อมูลก่อน</p>

      <EditProfile open={edit} onClose={() => setEdit(false)} name={p?.display_name ?? ''} salary={p?.salary_day ?? null} onSave={async (patch) => { await saveProfile(patch); toast('บันทึกข้อมูลแล้ว'); }} />
      <ChangePassword open={pw} onClose={() => setPw(false)} />
    </div>
  );
}

function Mini({ icon, v, l }: { icon: React.ReactNode; v: string; l: string }) {
  return <div className="rounded-2xl bg-cream-100 py-2.5 dark:bg-ink-700"><div className="flex justify-center">{icon}</div><p className="font-game text-lg font-black">{v}</p><p className="text-[11px] text-neutral-500">{l}</p></div>;
}
function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return <div><dt className="text-xs text-neutral-500">{k}</dt><dd className="font-semibold">{v}</dd></div>;
}

function EditProfile({ open, onClose, name, salary, onSave }: { open: boolean; onClose: () => void; name: string; salary: number | null; onSave: (p: { display_name: string | null; salary_day: number | null }) => Promise<void> }) {
  const [n, setN] = useState(name), [sd, setSd] = useState(salary ? String(salary) : '');
  const [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="แก้ไขข้อมูล">
      <div className="space-y-4" key={String(open)}>
        <Field label="ชื่อที่แสดง"><Input defaultValue={name} maxLength={60} onChange={(e) => setN(e.target.value)} /></Field>
        <Field label="วันเงินเดือนเข้า"><Select defaultValue={salary ?? ''} onChange={(e) => setSd(e.target.value)}><option value="">ไม่กำหนด</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>วันที่ {i + 1}</option>)}</Select></Field>
        <ErrorText>{err}</ErrorText>
        <Button block loading={busy} onClick={async () => { setBusy(true); try { await onSave({ display_name: n.trim() || null, salary_day: sd ? Number(sd) : null }); onClose(); } catch (e) { setErr(thaiError(e)); } finally { setBusy(false); } }}>บันทึก</Button>
      </div>
    </Sheet>
  );
}

function ChangePassword({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useUi();
  const [a, setA] = useState(''), [b, setB] = useState('');
  const [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function go() {
    if (a.length < 8) return setErr('รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');
    if (a !== b) return setErr('รหัสผ่านสองช่องไม่ตรงกัน');
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: a });
      if (error) throw error;
      toast('เปลี่ยนรหัสผ่านแล้ว'); setA(''); setB(''); onClose();
    } catch (e) { setErr(thaiError(e)); } finally { setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title="เปลี่ยนรหัสผ่านบัญชี">
      <div className="space-y-4">
        <Field label="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)"><Input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></Field>
        <Field label="ยืนยันรหัสผ่านใหม่"><Input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
        <Button block loading={busy} onClick={go}>เปลี่ยนรหัสผ่าน</Button>
        <p className="text-xs text-neutral-500">รหัสผ่านนี้ใช้เข้าสู่ระบบ และใช้กู้คืนเมื่อลืม PIN ข้อมูลการเงินไม่เปลี่ยน</p>
      </div>
    </Sheet>
  );
}
