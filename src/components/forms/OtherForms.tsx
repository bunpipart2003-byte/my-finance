import { useAuth } from '../../context/AuthContext';
import { GOAL_PRESETS, GoalImage } from '../GoalImage';
import { uploadReceipt } from '../../services/receipts';
import { useEffect, useState, type FormEvent } from 'react';
import { Button, ConfirmButton, ErrorText, Field, Input, MoneyInput, Select, Seg, Sheet, Textarea } from '../ui';
import { useData } from '../../context/DataContext';
import { money, parseAmount, toLocalInput, uuid } from '../../lib/format';
import { savingsBalance } from '../../lib/calc';
import type { Bill, Budget, SavingsGoal, SavingsTx } from '../../lib/types';
import { useSave } from './useSave';
import { useUi } from '../../context/UiContext';
import { WalletPicker, defaultWalletId, walletField } from '../WalletPicker';

// ---------- เป้าหมายการออม ----------
export function GoalForm({ open, onClose, initial, onDeleted }: { open: boolean; onClose: () => void; initial?: SavingsGoal | null; onDeleted?: () => void }) {
  const { create, update, remove, quickReady } = useData();
  const { user } = useAuth();
  const { busy, err, setErr, run } = useSave();
  const [name, setName] = useState(''), [target, setTarget] = useState(''), [date, setDate] = useState(''), [note, setNote] = useState('');
  const [image, setImage] = useState<string | null>('preset:piggy'), [file, setFile] = useState<File | null>(null), [fileUrl, setFileUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? ''); setTarget(initial ? String(initial.target_amount) : ''); setDate(initial?.target_date ?? ''); setNote(initial?.note ?? ''); setErr(null);
    setImage(initial?.image ?? 'preset:piggy'); setFile(null);
  }, [open, initial, setErr]);
  useEffect(() => { if (!file) return setFileUrl(null); const u = URL.createObjectURL(file); setFileUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = parseAmount(target);
    if (!name.trim()) return setErr('กรุณาใส่ชื่อเป้าหมาย');
    if (!(t > 0)) return setErr('กรุณาใส่ยอดเงินเป้าหมายมากกว่า 0');
    const row: Record<string, unknown> = { name: name.trim(), target_amount: t, target_date: date || null, note: note.trim() || null };
    if (await run(async () => {
      if (quickReady) row.image = file && user ? await uploadReceipt(user.id, file) : image;
      return initial ? update('savingsGoals', initial.id, row) : create('savingsGoals', row);
    }, initial ? 'แก้ไขเป้าหมายแล้ว' : 'สร้างเป้าหมายแล้ว')) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขเป้าหมาย' : 'สร้างเป้าหมายการออม'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อเป้าหมาย"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="เช่น เงินฉุกเฉิน, เที่ยวญี่ปุ่น" /></Field>
        <Field label="ยอดเงินเป้าหมาย (บาท)"><MoneyInput value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
        {quickReady && (
          <div>
            <span className="mb-2 block text-sm text-neutral-500">รูปเป้าหมาย</span>
            <div className="grid grid-cols-5 gap-2">
              {GOAL_PRESETS.map((p) => (
                <button type="button" key={p.key} onClick={() => { setImage(`preset:${p.key}`); setFile(null); }} aria-label={p.label} aria-pressed={!file && image === `preset:${p.key}`}
                  className={`press rounded-2xl p-0.5 ring-2 ${!file && image === `preset:${p.key}` ? 'ring-brand-500' : 'ring-transparent'}`}>
                  <GoalImage image={`preset:${p.key}`} className="aspect-square w-full" />
                </button>
              ))}
            </div>
            <label className="press mt-2 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-black/15 text-sm text-neutral-500 dark:border-white/20">
              {file && fileUrl ? <><img src={fileUrl} alt="" className="h-8 w-8 rounded-lg object-cover" />ใช้รูปนี้ · แตะเพื่อเปลี่ยน</> : image && !image.startsWith('preset:') ? 'ใช้รูปของคุณอยู่ · แตะเพื่อเปลี่ยน' : 'หรือเลือกรูปของคุณเอง'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        )}
        <Field label="อยากได้ภายในวันที่ (ไม่ใส่ก็ได้)"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="หมายเหตุ"><Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('savingsGoals', initial.id), 'ลบเป้าหมายแล้ว')) { onClose(); onDeleted?.(); } }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- ฝาก / ถอนเงินออม ----------
export function SavingsTxForm({ open, onClose, goal, initial, presetType = 'deposit' }: { open: boolean; onClose: () => void; goal: SavingsGoal; initial?: SavingsTx | null; presetType?: 'deposit' | 'withdraw' }) {
  const { data, create, update, remove } = useData();
  const { celebrate } = useUi();
  const { busy, err, setErr, run } = useSave();
  const [type, setType] = useState<'deposit' | 'withdraw'>(presetType);
  const [amount, setAmount] = useState(''), [when, setWhen] = useState(''), [note, setNote] = useState(''), [ref, setRef] = useState(uuid());
  const balance = savingsBalance(goal.id, data.savingsTx.filter((t) => t.id !== initial?.id));
  const { walletReady } = useData();
  const [wallet, setWallet] = useState('');
  useEffect(() => {
    if (!open) return;
    setType(initial?.type ?? presetType); setAmount(initial ? String(initial.amount) : ''); setWhen(toLocalInput(initial?.occurred_at ?? new Date())); setNote(initial?.note ?? ''); setRef(uuid()); setErr(null); setWallet(initial?.wallet_id ?? defaultWalletId(data));
  }, [open, initial, presetType, setErr]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!(a > 0)) return setErr('กรุณาใส่จำนวนเงินมากกว่า 0');
    if (type === 'withdraw' && a > balance) return setErr(`ถอนได้ไม่เกิน ${money(balance)} บาท`);
    const d = new Date(when);
    if (isNaN(d.getTime())) return setErr('กรุณาเลือกวันที่');
    const row = { goal_id: goal.id, type, amount: a, occurred_at: d.toISOString(), note: note.trim() || null, ...walletField(walletReady, wallet) };
    const target = Number(goal.target_amount), after = balance + (type === 'deposit' ? a : -a);
    const beforeAll = savingsBalance(goal.id, data.savingsTx);
    if (await run(() => (initial ? update('savingsTx', initial.id, row) : create('savingsTx', { ...row, client_ref: ref })), type === 'deposit' ? 'บันทึกเงินออมแล้ว' : 'บันทึกการถอนแล้ว')) {
      onClose();
      if (beforeAll < target && after >= target) celebrate({ kind: 'big', title: 'ถึงเป้าหมายแล้ว!', text: `ออมครบ ${money(target)} บาท สำหรับ "${goal.name}"` });
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title={goal.name}>
      <form onSubmit={submit} className="space-y-4">
        <Seg value={type} onChange={setType} options={[{ value: 'deposit', label: 'ออมเงิน' }, { value: 'withdraw', label: 'ถอนเงิน' }]} />
        <p className="text-sm text-neutral-500">เงินออมในเป้าหมายนี้ {money(balance)} บาท</p>
        <Field label="จำนวนเงิน (บาท)"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="วันที่"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <WalletPicker value={wallet} onChange={setWallet} label={type === 'deposit' ? 'โอนออกจากบัญชี' : 'ถอนเข้าบัญชี'} />
        <Field label="หมายเหตุ"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('savingsTx', initial.id), 'ลบรายการแล้ว')) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- งบประมาณ ----------
export function BudgetForm({ open, onClose, month, initial }: { open: boolean; onClose: () => void; month: string; initial?: Budget | null }) {
  const { data, create, update, remove } = useData();
  const { busy, err, setErr, run } = useSave();
  const [cat, setCat] = useState(''), [amount, setAmount] = useState(''), [alert, setAlert] = useState('80');
  useEffect(() => {
    if (!open) return;
    setCat(initial?.expense_category_id ?? ''); setAmount(initial ? String(initial.amount) : ''); setAlert(String(initial?.alert_percent ?? 80)); setErr(null);
  }, [open, initial, setErr]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!(a > 0)) return setErr('กรุณาใส่งบมากกว่า 0');
    const dup = data.budgets.find((b) => b.month.slice(0, 7) === month && (b.expense_category_id ?? '') === cat && b.id !== initial?.id);
    if (dup) return setErr('มีงบของหมวดนี้ในเดือนนี้แล้ว แตะที่งบเดิมเพื่อแก้ไข');
    const row = { month: month + '-01', expense_category_id: cat || null, amount: a, alert_percent: Number(alert) };
    if (await run(() => (initial ? update('budgets', initial.id, row) : create('budgets', row)), 'บันทึกงบแล้ว')) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขงบ' : 'ตั้งงบรายจ่าย'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="หมวดหมู่">
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">งบรวมทั้งเดือน</option>
            {data.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="งบต่อเดือน (บาท)"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="เตือนเมื่อใช้ไปถึง">
          <Select value={alert} onChange={(e) => setAlert(e.target.value)}>{[50, 70, 80, 90, 100].map((n) => <option key={n} value={n}>{n}% ของงบ</option>)}</Select>
        </Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('budgets', initial.id), 'ลบงบแล้ว')) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------- บิลประจำ ----------
export function BillForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Bill | null }) {
  const { data, create, update, remove } = useData();
  const { busy, err, setErr, run } = useSave();
  const [f, setF] = useState({ name: '', amount: '', due: '1', cat: '', remind: '3', active: true, note: '' });
  useEffect(() => {
    if (!open) return;
    setF({ name: initial?.name ?? '', amount: initial && Number(initial.amount) ? String(initial.amount) : '', due: String(initial?.due_day ?? 1), cat: initial?.expense_category_id ?? '', remind: String(initial?.remind_days_before ?? 3), active: initial?.active ?? true, note: initial?.note ?? '' });
    setErr(null);
  }, [open, initial, setErr]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = f.amount.trim() ? parseAmount(f.amount) : 0;
    if (!f.name.trim()) return setErr('กรุณาใส่ชื่อบิล');
    if (!(a >= 0)) return setErr('จำนวนเงินไม่ถูกต้อง');
    const row = { name: f.name.trim(), amount: a, due_day: Number(f.due), expense_category_id: f.cat || null, remind_days_before: Number(f.remind), active: f.active, note: f.note.trim() || null };
    if (await run(() => (initial ? update('bills', initial.id, row) : create('bills', row)), 'บันทึกบิลแล้ว')) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขบิล' : 'เพิ่มบิลประจำ'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อบิล"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} placeholder="เช่น ค่าไฟ, ค่าเน็ต, ค่าเช่า" /></Field>
        <Field label="จำนวนเงินโดยประมาณ (บาท)"><Input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="0" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="จ่ายทุกวันที่"><Select value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select></Field>
          <Field label="เตือนล่วงหน้า"><Select value={f.remind} onChange={(e) => setF({ ...f, remind: e.target.value })}>{[0, 1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n ? `${n} วัน` : 'วันครบกำหนด'}</option>)}</Select></Field>
        </div>
        <Field label="หมวดหมู่รายจ่าย"><Select value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}><option value="">ไม่ระบุ</option>{data.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-brand-600" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> ใช้งานอยู่ (แสดงในปฏิทินและแจ้งเตือน)</label>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('bills', initial.id), 'ลบบิลแล้ว')) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}
