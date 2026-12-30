import { useEffect, useState, type FormEvent } from 'react';
import { Button, ConfirmButton, ErrorText, Field, Input, MoneyInput, Select, Sheet, Textarea } from '../ui';
import { useData } from '../../context/DataContext';
import { money, parseAmount, round2, todayKey, toLocalInput, uuid } from '../../lib/format';
import { debtStats } from '../../lib/calc';
import type { Debt, DebtInstallment, DebtPayment } from '../../lib/types';
import { useSave } from './useSave';
import { useUi } from '../../context/UiContext';

import { DEBT_TYPES_LIST } from '../../lib/debtTypes';
import { WalletPicker, defaultWalletId, walletField } from '../WalletPicker';

export const DEBT_TYPES = DEBT_TYPES_LIST;

export function DebtForm({ open, onClose, initial, onDeleted }: { open: boolean; onClose: () => void; initial?: Debt | null; onDeleted?: () => void }) {
  const { create, update, remove } = useData();
  const { busy, err, setErr, run } = useSave();
  const [f, setF] = useState({ name: '', type: DEBT_TYPES[0], principal: '', opening: '', rate: '', monthly: '', due: '', remind: '3', start: todayKey(), note: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (!open) return;
    const d = initial;
    setF({
      name: d?.creditor_name ?? '', type: d?.debt_type ?? DEBT_TYPES[0], principal: d ? String(d.principal) : '', opening: d ? String(d.opening_balance) : '',
      rate: d && Number(d.interest_rate) ? String(d.interest_rate) : '', monthly: d && Number(d.monthly_payment) ? String(d.monthly_payment) : '',
      due: d?.due_day ? String(d.due_day) : '', remind: String(d?.remind_days_before ?? 3), start: d?.start_date ?? todayKey(), note: d?.note ?? '',
    });
    setErr(null);
  }, [open, initial, setErr]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const principal = parseAmount(f.principal);
    const opening = f.opening.trim() ? parseAmount(f.opening) : principal;
    const rate = f.rate.trim() ? parseAmount(f.rate) : 0;
    const monthly = f.monthly.trim() ? parseAmount(f.monthly) : 0;
    if (!f.name.trim()) return setErr('กรุณาใส่ชื่อเจ้าหนี้');
    if (!(principal > 0)) return setErr('กรุณาใส่ยอดหนี้เริ่มต้นมากกว่า 0');
    if (!(opening >= 0) || opening > principal) return setErr('ยอดหนี้คงเหลือต้องไม่เกินยอดหนี้เริ่มต้น');
    if (!(rate >= 0) || rate > 100) return setErr('อัตราดอกเบี้ยไม่ถูกต้อง');
    if (!(monthly >= 0)) return setErr('ยอดผ่อนต่อเดือนไม่ถูกต้อง');
    const row = {
      creditor_name: f.name.trim(), debt_type: f.type, principal, opening_balance: opening, interest_rate: rate, monthly_payment: monthly,
      due_day: f.due ? Number(f.due) : null, remind_days_before: Number(f.remind) || 0, start_date: f.start || todayKey(), note: f.note.trim() || null,
    };
    const ok = await run(() => (initial ? update('debts', initial.id, row) : create('debts', row)), initial ? 'แก้ไขหนี้แล้ว' : 'เพิ่มหนี้แล้ว');
    if (ok) onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขหนี้' : 'เพิ่มเจ้าหนี้'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อเจ้าหนี้"><Input value={f.name} onChange={set('name')} maxLength={100} placeholder="เช่น ธนาคาร, บัตรเครดิต, ชื่อคน" /></Field>
        <Field label="ประเภทหนี้"><Select value={f.type} onChange={set('type')}>{DEBT_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="ยอดหนี้เริ่มต้น (บาท)"><MoneyInput value={f.principal} onChange={set('principal')} /></Field>
        <Field label="ยอดหนี้คงเหลือตอนนี้ (บาท)" hint="ถ้าเพิ่งเริ่มกู้ ไม่ต้องใส่ จะใช้ยอดหนี้เริ่มต้น การชำระที่บันทึกในแอปจะหักจากยอดนี้"><Input inputMode="decimal" value={f.opening} onChange={set('opening')} placeholder="เท่ากับยอดหนี้เริ่มต้น" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ดอกเบี้ย (% ต่อปี)"><Input inputMode="decimal" value={f.rate} onChange={set('rate')} placeholder="0" /></Field>
          <Field label="ยอดผ่อนต่อเดือน"><Input inputMode="decimal" value={f.monthly} onChange={set('monthly')} placeholder="0" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ครบกำหนดชำระทุกวันที่">
            <Select value={f.due} onChange={set('due')}><option value="">ไม่กำหนด</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>
          </Field>
          <Field label="เตือนล่วงหน้า">
            <Select value={f.remind} onChange={set('remind')}>{[0, 1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n ? `${n} วัน` : 'วันครบกำหนด'}</option>)}</Select>
          </Field>
        </div>
        <Field label="วันที่เริ่มหนี้"><Input type="date" value={f.start} onChange={set('start')} /></Field>
        <Field label="หมายเหตุ"><Textarea value={f.note} onChange={set('note')} maxLength={500} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { const ok = await run(() => remove('debts', initial.id), 'ลบหนี้และประวัติการชำระแล้ว'); if (ok) { onClose(); onDeleted?.(); } }}>ลบหนี้</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function PaymentForm({ open, onClose, debt, initial, installment }: { open: boolean; onClose: () => void; debt: Debt; initial?: DebtPayment | null; installment?: DebtInstallment | null }) {
  const { data, walletReady, create, update, remove } = useData();
  const [wallet, setWallet] = useState('');
  const { celebrate } = useUi();
  const { busy, err, setErr, run } = useSave();
  const [amount, setAmount] = useState('');
  const [interest, setInterest] = useState('');
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const [ref, setRef] = useState(uuid());
  const st = debtStats(debt, data.debtPayments.filter((p) => p.id !== initial?.id));

  useEffect(() => {
    if (!open) return;
    const s = debtStats(debt, data.debtPayments.filter((p) => p.id !== initial?.id));
    const suggest = Number(debt.monthly_payment) ? Math.min(Number(debt.monthly_payment), round2(s.remaining + s.monthlyInterest)) : 0;
    // จ่ายตามงวดในตารางผ่อน: ใช้ยอดตามเอกสาร ไม่คำนวณประมาณ
    const instTotal = installment ? (installment.total ?? (installment.principal !== null && installment.interest !== null ? round2(Number(installment.principal) + Number(installment.interest)) : null)) : null;
    setAmount(initial ? String(initial.amount) : instTotal !== null ? String(instTotal) : suggest ? String(suggest) : '');
    setInterest(initial ? String(initial.interest_amount || '') : installment ? (installment.interest !== null ? String(installment.interest) : '') : s.monthlyInterest ? String(s.monthlyInterest) : '');
    setWhen(toLocalInput(initial?.paid_at ?? new Date()));
    setNote(initial?.note ?? '');
    setWallet(initial?.wallet_id ?? defaultWalletId(data));
    setRef(uuid());
    setErr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, debt.id, installment?.id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount), i = interest.trim() ? parseAmount(interest) : 0;
    if (!(a > 0)) return setErr('กรุณาใส่ยอดชำระมากกว่า 0');
    if (!(i >= 0) || i > a) return setErr('ส่วนที่เป็นดอกเบี้ยต้องไม่เกินยอดชำระ');
    if (round2(a - i) > st.remaining + 0.009) return setErr(`เงินต้นที่ชำระเกินหนี้คงเหลือ (${money(st.remaining)} บาท)`);
    const d = new Date(when);
    if (isNaN(d.getTime())) return setErr('กรุณาเลือกวันที่');
    const row: Record<string, unknown> = { debt_id: debt.id, amount: a, interest_amount: i, paid_at: d.toISOString(), note: note.trim() || null, ...walletField(walletReady, wallet) };
    if (installment && !initial) row.installment_id = installment.id;
    const closing = st.remaining > 0 && round2(st.remaining - (a - i)) <= 0;
    const ok = await run(() => (initial ? update('debtPayments', initial.id, row) : create('debtPayments', { ...row, client_ref: ref })), initial ? 'แก้ไขการชำระแล้ว' : 'บันทึกการชำระหนี้แล้ว');
    if (ok) {
      onClose();
      if (closing) {
        const others = data.debts.filter((x) => x.id !== debt.id).every((x) => debtStats(x, data.debtPayments).remaining <= 0);
        celebrate({ kind: 'big', title: others ? 'DEBT FREE!' : 'ปิดหนี้สำเร็จ!', text: others ? 'ปลดหนี้ครบทุกก้อนแล้ว ยินดีด้วย!' : `ปิดหนี้ "${debt.creditor_name}" เรียบร้อย` });
      }
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขการชำระ' : installment ? `ชำระงวดที่ ${installment.no}` : `ชำระหนี้ ${debt.creditor_name}`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-900/50 dark:text-brand-100">หนี้คงเหลือ {money(st.remaining)} บาท{st.monthlyInterest ? ` · ดอกเบี้ยเดือนนี้ประมาณ ${money(st.monthlyInterest)} บาท` : ''}</p>
        <Field label="ยอดที่ชำระ (บาท)"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Field label="ในยอดนี้เป็นดอกเบี้ย (บาท)" hint="ส่วนที่เหลือจะไปหักเงินต้น ถ้าไม่มีดอกเบี้ยให้เว้นว่าง"><Input inputMode="decimal" value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="0" /></Field>
        <Field label="วันที่ชำระ"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <WalletPicker value={wallet} onChange={setWallet} label="จ่ายจากบัญชี" />
        <Field label="หมายเหตุ"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        <p className="text-xs text-neutral-500">การชำระหนี้หักจากยอดเงินคงเหลือ แต่ไม่นับเป็นรายจ่าย จึงไม่ถูกนับซ้ำ</p>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { const ok = await run(() => remove('debtPayments', initial.id), 'ลบการชำระแล้ว'); if (ok) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]">บันทึกการชำระ</Button>
        </div>
      </form>
    </Sheet>
  );
}
