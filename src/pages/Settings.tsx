import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, Trash2 } from 'lucide-react';
import { Bell, ChevronRight, Database, KeyRound, LogOut, Moon, Receipt, Tags, Upload, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, ConfirmButton, Empty, ErrorText, Fab, Field, Input, Money, PageHeader, Select, Seg, Sheet } from '../components/ui';
import { BillForm } from '../components/forms/OtherForms';
import { useSave } from '../components/forms/useSave';
import { hashPin, validPin } from '../lib/pin';
import { resetConfig, supabaseUrl, thaiError } from '../lib/supabase';
import { saveFile } from '../lib/export';
import { makeBackup, restoreBackup } from '../services/backup';
import { todayKey } from '../lib/format';
import { nextOccurrence } from '../lib/calc';
import type { Bill, Category } from '../lib/types';

export function Settings() {
  const { user, signOut } = useAuth();
  const { data, saveProfile, reload } = useData();
  const { toast } = useUi();
  const p = data.profile;
  const [name, setName] = useState(p?.display_name ?? '');
  const [pinOpen, setPinOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setName(p?.display_name ?? ''), [p?.display_name]);

  async function save(patch: Parameters<typeof saveProfile>[0], msg = 'บันทึกแล้ว') {
    try { await saveProfile(patch); toast(msg); } catch (e) { toast(thaiError(e), 'err'); }
  }

  async function backup() {
    try {
      await saveFile(new Blob([JSON.stringify(makeBackup(data), null, 2)], { type: 'application/json' }), `myfinance-backup-${todayKey()}.json`);
      toast('สร้างไฟล์สำรองแล้ว');
    } catch (e) { toast(thaiError(e), 'err'); }
  }

  async function restore(file: File) {
    if (!user) return;
    setRestoring(true);
    try {
      const n = await restoreBackup(JSON.parse(await file.text()), data, user.id);
      await reload();
      toast(`กู้คืนข้อมูลแล้ว ${n} รายการ`);
    } catch (e) { toast(e instanceof SyntaxError ? 'อ่านไฟล์ไม่ได้ ไฟล์อาจเสีย' : thaiError(e), 'err'); } finally {
      setRestoring(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="ตั้งค่า" />
      <Section icon={<User size={18} />} title="บัญชีผู้ใช้">
        <p className="mb-3 text-sm text-neutral-500">{user?.email}</p>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="ชื่อที่ใช้แสดง" />
          <Button variant="soft" onClick={() => save({ display_name: name.trim() || null })}>บันทึก</Button>
        </div>
        <Field label="วันเงินเดือนเข้า (ใช้ในปฏิทินและแจ้งเตือน)">
          <Select value={p?.salary_day ?? ''} onChange={(e) => save({ salary_day: e.target.value ? Number(e.target.value) : null })}>
            <option value="">ไม่กำหนด</option>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>วันที่ {i + 1}</option>)}
          </Select>
        </Field>
      </Section>

      <Section icon={<Moon size={18} />} title="หน้าตาแอป">
        <Seg value={p?.theme ?? 'light'} onChange={(v) => save({ theme: v })} options={[{ value: 'light', label: 'โหมดสว่าง' }, { value: 'dark', label: 'โหมดมืด' }, { value: 'system', label: 'ตามเครื่อง' }]} />
      </Section>

      <Favorites />

      <Section icon={<KeyRound size={18} />} title="ความปลอดภัย">
        <Toggle label="ซ่อนยอดเงิน" hint="แสดงจำนวนเงินเป็น •••••• ทุกหน้า" checked={!!p?.hide_amounts} onChange={(v) => save({ hide_amounts: v })} />
        <div className="mt-3 flex items-center justify-between gap-3">
          <div><p className="font-medium">รหัส PIN และล็อกหน้าจอ</p><p className="text-xs text-neutral-500">{p?.pin_hash ? 'เปิดอยู่ · ล็อกเมื่อเปิดแอปและเมื่อออกจากแอปเกิน 1 นาที' : 'ยังไม่ได้ตั้ง'}</p></div>
          <Button variant="soft" onClick={() => setPinOpen(true)}>{p?.pin_hash ? 'เปลี่ยน' : 'ตั้ง PIN'}</Button>
        </div>
        {p?.pin_hash && <ConfirmButton className="mt-3 w-full" onConfirm={() => save({ pin_hash: null }, 'ปิดการใช้ PIN แล้ว')}>ปิดการใช้ PIN</ConfirmButton>}
      </Section>

      <Section icon={<Database size={18} />} title="ข้อมูล">
        <LinkRow to="/settings/categories" icon={<Tags size={18} />} label="จัดการหมวดหมู่" />
        <LinkRow to="/bills" icon={<Receipt size={18} />} label="บิลประจำ" />
        <LinkRow to="/notifications" icon={<Bell size={18} />} label="การแจ้งเตือน" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="soft" onClick={backup}>สำรองข้อมูล</Button>
          <Button variant="ghost" loading={restoring} onClick={() => fileRef.current?.click()}><Upload size={16} />กู้คืนข้อมูล</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </div>
        <p className="mt-2 text-xs text-neutral-500">ไฟล์สำรองเป็น JSON เก็บทุกอย่างยกเว้นรูปใบเสร็จ การกู้คืนจะเพิ่มหรือทับรายการเดิม ไม่ลบข้อมูลที่มีอยู่</p>
      </Section>

      <Section icon={<Database size={18} />} title="ฐานข้อมูลที่เชื่อมอยู่">
        <p className="break-all text-sm text-neutral-500">{supabaseUrl}</p>
        <ConfirmButton className="w-full" onConfirm={() => resetConfig()}>เปลี่ยนฐานข้อมูล Supabase</ConfirmButton>
      </Section>

      <Button variant="danger" block onClick={() => signOut()}><LogOut size={18} />ออกจากระบบ</Button>
      <p className="pb-4 text-center text-xs text-neutral-500">MY FINANCE เวอร์ชัน 1.0.0</p>
      <PinSheet open={pinOpen} onClose={() => setPinOpen(false)} />
    </div>
  );
}

function PinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { data, saveProfile } = useData();
  const { busy, err, setErr, run } = useSave();
  const [cur, setCur] = useState(''), [a, setA] = useState(''), [b, setB] = useState('');
  useEffect(() => { if (open) { setCur(''); setA(''); setB(''); setErr(null); } }, [open, setErr]);
  const has = !!data.profile?.pin_hash;
  async function submit() {
    if (!user) return;
    if (has && (await hashPin(cur, user.id)) !== data.profile?.pin_hash) return setErr('PIN เดิมไม่ถูกต้อง');
    if (!validPin(a)) return setErr('PIN ต้องเป็นตัวเลข 6 หลัก');
    if (a !== b) return setErr('PIN ทั้งสองช่องไม่ตรงกัน');
    if (await run(async () => saveProfile({ pin_hash: await hashPin(a, user.id) }), 'ตั้ง PIN แล้ว')) onClose();
  }
  const pinInput = (v: string, set: (s: string) => void, label: string) => (
    <Field label={label}><Input type="password" inputMode="numeric" maxLength={6} value={v} onChange={(e) => set(e.target.value.replace(/\D/g, ''))} autoComplete="off" /></Field>
  );
  return (
    <Sheet open={open} onClose={onClose} title={has ? 'เปลี่ยน PIN' : 'ตั้ง PIN'}>
      <div className="space-y-4">
        {has && pinInput(cur, setCur, 'PIN เดิม')}
        {pinInput(a, setA, 'PIN ใหม่ 6 หลัก')}
        {pinInput(b, setB, 'ยืนยัน PIN ใหม่')}
        <p className="text-xs text-neutral-500">ถ้าลืม PIN ให้แตะ "ออกจากระบบ" ที่หน้าล็อก แล้วเข้าสู่ระบบด้วยอีเมลและรหัสผ่านอีกครั้ง จากนั้นตั้ง PIN ใหม่ที่หน้านี้</p>
        <ErrorText>{err}</ErrorText>
        <Button block loading={busy} onClick={submit}>บันทึก PIN</Button>
      </div>
    </Sheet>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <Card><h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300">{icon}</span>{title}</h2><div className="space-y-3">{children}</div></Card>;
}
function LinkRow({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return <Link to={to} className="flex items-center gap-3 rounded-2xl py-2"><span className="text-neutral-500">{icon}</span><span className="flex-1 font-medium">{label}</span><ChevronRight size={18} className="text-neutral-400" /></Link>;
}
function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span><span className="block font-medium">{label}</span>{hint && <span className="block text-xs text-neutral-500">{hint}</span>}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-7 w-12 flex-none rounded-full bg-black/15 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-brand-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400 dark:bg-white/15" />
    </label>
  );
}

// ---------- หมวดหมู่ ----------
export function Categories() {
  const { data, create, update, remove } = useData();
  const { toast } = useUi();
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [name, setName] = useState('');
  const [edit, setEdit] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const key = tab === 'income' ? 'incomeCategories' : 'expenseCategories';
  const list = data[key];
  const used = (id: string) => data.transactions.filter((t) => t.income_category_id === id || t.expense_category_id === id).length;

  async function add() {
    const n = name.trim();
    if (!n) return;
    if (list.some((c) => c.name === n)) return toast('มีหมวดนี้แล้ว', 'err');
    try { await create(key, { name: n, sort_order: list.length + 1 }); setName(''); toast('เพิ่มหมวดแล้ว'); } catch (e) { toast(thaiError(e), 'err'); }
  }
  return (
    <div>
      <PageHeader title="หมวดหมู่" back />
      <Seg value={tab} onChange={setTab} options={[{ value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />
      <div className="mb-4 flex gap-2"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="ชื่อหมวดใหม่" onKeyDown={(e) => e.key === 'Enter' && add()} /><Button onClick={add}>เพิ่ม</Button></div>
      <Card className="py-1">
        {list.map((c) => (
          <button key={c.id} onClick={() => { setEdit(c); setEditName(c.name); }} className="flex w-full items-center justify-between border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
            <span className="font-medium">{c.name}</span><span className="text-xs text-neutral-500">{used(c.id)} รายการ</span>
          </button>
        ))}
      </Card>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="แก้ไขหมวด">
        {edit && (
          <div className="space-y-4">
            <Field label="ชื่อหมวด"><Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={60} /></Field>
            <p className="text-xs text-neutral-500">ถ้าลบหมวด รายการที่ใช้หมวดนี้ {used(edit.id)} รายการจะยังอยู่ แต่จะแสดงเป็นหมวด "อื่น ๆ"</p>
            <div className="flex gap-2">
              <ConfirmButton className="flex-1" onConfirm={async () => { try { await remove(key, edit.id); setEdit(null); toast('ลบหมวดแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }}>ลบ</ConfirmButton>
              <Button className="flex-[2]" onClick={async () => { const n = editName.trim(); if (!n) return; try { await update(key, edit.id, { name: n }); setEdit(null); toast('บันทึกแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }}>บันทึก</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

// ---------- บิลประจำ ----------
export function Bills() {
  const { data } = useData();
  const [form, setForm] = useState<{ open: boolean; initial: Bill | null }>({ open: false, initial: null });
  const monthlyTotal = data.bills.filter((b) => b.active).reduce((a, b) => a + Number(b.amount), 0);
  return (
    <div>
      <PageHeader title="บิลประจำ" back />
      <Card className="mb-3"><p className="text-xs text-neutral-500">บิลที่ใช้งานอยู่รวมต่อเดือน</p><p className="text-2xl font-bold"><Money value={monthlyTotal} /> บาท</p></Card>
      {data.bills.length === 0 ? <Empty icon={<Receipt size={40} />} title="ยังไม่มีบิลประจำ" text="เพิ่มบิล เช่น ค่าไฟ ค่าเน็ต เพื่อให้ขึ้นในปฏิทินและแจ้งเตือนก่อนถึงวันจ่าย" /> : (
        <Card className="py-1">
          {data.bills.map((b) => (
            <button key={b.id} onClick={() => setForm({ open: true, initial: b })} className="flex w-full items-center justify-between gap-3 border-b border-black/5 py-3 text-left last:border-0 dark:border-white/5">
              <span><span className={`block font-medium ${b.active ? '' : 'text-neutral-400 line-through'}`}>{b.name}</span><span className="block text-xs text-neutral-500">ทุกวันที่ {b.due_day} · ครั้งถัดไป {new Date(nextOccurrence(b.due_day) + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span></span>
              <Money value={b.amount} className="font-semibold" />
            </button>
          ))}
        </Card>
      )}
      <Fab label="เพิ่มบิล" onClick={() => setForm({ open: true, initial: null })} />
      <BillForm open={form.open} onClose={() => setForm({ open: false, initial: null })} initial={form.initial} />
    </div>
  );
}

// ---------- รายการโปรด ----------
function Favorites() {
  const { data, quickReady, remove } = useData();
  const { toast } = useUi();
  if (!quickReady) return null;
  return (
    <Section icon={<Star size={18} />} title="รายการโปรด">
      {data.quickEntries.length === 0 ? <p className="text-sm text-neutral-500">ยังไม่มี ตอนเพิ่มรายการ ติ๊ก "เก็บเป็นรายการโปรด" ครั้งหน้าแตะครั้งเดียวก็กรอกให้</p>
        : data.quickEntries.map((q) => (
          <div key={q.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{q.name}</span><span className="text-xs text-neutral-500">{q.type === 'income' ? 'รายรับ' : 'รายจ่าย'}{q.amount ? ` · ${Number(q.amount).toLocaleString('th-TH')} บาท` : ''}</span></span>
            <button onClick={async () => { try { await remove('quickEntries', q.id); toast('ลบรายการโปรดแล้ว'); } catch (e) { toast(thaiError(e), 'err'); } }} className="grid h-10 w-10 place-items-center rounded-xl bg-black/5 text-neutral-500 dark:bg-white/5" aria-label={`ลบ ${q.name}`}><Trash2 size={16} /></button>
          </div>
        ))}
    </Section>
  );
}
