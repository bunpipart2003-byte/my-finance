import { useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button, ConfirmButton, ErrorText, Field, Input, MoneyInput, Select, Seg, Sheet, Textarea } from '../ui';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { parseAmount, toLocalInput, uuid } from '../../lib/format';
import type { Transaction, TxType } from '../../lib/types';
import { deleteReceipt, receiptUrl, uploadReceipt } from '../../services/receipts';
import { useSave } from './useSave';

export interface TxPrefill { amount?: number; categoryId?: string | null; note?: string }

export function TxForm({ open, onClose, initial, presetType = 'expense', prefill }: { open: boolean; onClose: () => void; initial?: Transaction | null; presetType?: TxType; prefill?: TxPrefill | null }) {
  const { data, create, update, remove } = useData();
  const { user } = useAuth();
  const { busy, err, setErr, run } = useSave();
  const [type, setType] = useState<TxType>(presetType);
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState('');
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ref, setRef] = useState(uuid());
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setFileUrl(null);
    const u = URL.createObjectURL(file);
    setFileUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    if (!open) return;
    const t = initial;
    setType(t?.type ?? presetType);
    setAmount(t ? String(t.amount) : prefill?.amount ? String(prefill.amount) : '');
    setCat((t ? (t.type === 'income' ? t.income_category_id : t.expense_category_id) : prefill?.categoryId) ?? '');
    setWhen(toLocalInput(t?.occurred_at ?? new Date()));
    setNote(t?.note ?? prefill?.note ?? '');
    setFile(null);
    setReceipt(t?.receipt_path ?? null);
    setPreview(null);
    setRef(uuid());
    setErr(null);
    if (t?.receipt_path) receiptUrl(t.receipt_path).then(setPreview).catch(() => setPreview(null));
  }, [open, initial, presetType, prefill, setErr]);

  const cats = type === 'income' ? data.incomeCategories : data.expenseCategories;
  useEffect(() => {
    if (open && !cats.some((c) => c.id === cat)) setCat(cats[0]?.id ?? '');
  }, [type, cats, cat, open]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!(a > 0)) return setErr('กรุณาใส่จำนวนเงินมากกว่า 0');
    if (a > 1e11) return setErr('จำนวนเงินมากเกินไป');
    if (!cat) return setErr('กรุณาเลือกหมวดหมู่');
    const d = new Date(when);
    if (isNaN(d.getTime())) return setErr('กรุณาเลือกวันที่และเวลา');
    const ok = await run(async () => {
      let receipt_path = receipt;
      if (file && user) receipt_path = await uploadReceipt(user.id, file);
      const row = {
        type, amount: a, occurred_at: d.toISOString(), note: note.trim() || null, receipt_path,
        income_category_id: type === 'income' ? cat : null,
        expense_category_id: type === 'expense' ? cat : null,
      };
      if (initial) {
        await update('transactions', initial.id, row);
        if (initial.receipt_path && initial.receipt_path !== receipt_path) await deleteReceipt(initial.receipt_path);
      } else await create('transactions', { ...row, client_ref: ref });
    }, initial ? 'แก้ไขรายการแล้ว' : 'บันทึกรายการแล้ว');
    if (ok) onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขรายการ' : 'เพิ่มรายการ'}>
      <form onSubmit={submit} className="space-y-4">
        <Seg value={type} onChange={setType} options={[{ value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />
        <Field label="จำนวนเงิน (บาท)"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus={!initial} /></Field>
        <Field label="หมวดหมู่">
          <Select value={cat} onChange={(e) => setCat(e.target.value)}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="วันที่และเวลา"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label="หมายเหตุ (ไม่ใส่ก็ได้)"><Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
        {type === 'expense' && (
          <div>
            <span className="mb-1 block text-sm text-neutral-500">รูปใบเสร็จ (ไม่ใส่ก็ได้)</span>
            {(preview || file) && (receipt || file) ? (
              <div className="relative">
                <img src={(file ? fileUrl : preview) ?? ''} alt="ใบเสร็จ" className="max-h-56 w-full rounded-2xl object-contain bg-black/5" />
                <button type="button" onClick={() => { setFile(null); setReceipt(null); setPreview(null); }} className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white" aria-label="เอารูปออก"><Trash2 size={18} /></button>
              </div>
            ) : (
              <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-black/20 text-neutral-500 dark:border-white/20">
                <ImagePlus size={20} /> แนบรูปใบเสร็จ
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            )}
          </div>
        )}
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { const ok = await run(async () => { await remove('transactions', initial.id); if (initial.receipt_path) await deleteReceipt(initial.receipt_path); }, 'ลบรายการแล้ว'); if (ok) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}
