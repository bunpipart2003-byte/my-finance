import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRightLeft, Archive, ChevronDown, Pencil, Plus } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, ConfirmButton, Empty, ErrorText, Field, Input, Money, PageHeader, Seg, Sheet } from '../components/ui';
import { KIND_LABEL, KindIcon, defaultWalletId } from '../components/WalletPicker';
import { useSave } from '../components/forms/useSave';
import { txMonthKey, walletBalances } from '../lib/calc';
import { clsx, fmtDate, money, monthKey, parseAmount, toLocalInput, uuid } from '../lib/format';
import type { Wallet, WalletKind, WalletTransfer } from '../lib/types';

/** บัญชี/กระเป๋าเงิน: ยอดแต่ละบัญชี และโอนระหว่างบัญชี (การโอนไม่นับเป็นรายรับหรือรายจ่าย) */
export function Wallets() {
  const { data, walletReady } = useData();
  const bal = useMemo(() => walletBalances(data), [data]);
  const [edit, setEdit] = useState<{ open: boolean; w: Wallet | null }>({ open: false, w: null });
  const [tr, setTr] = useState<{ open: boolean; t: WalletTransfer | null }>({ open: false, t: null });
  const [showArchived, setShowArchived] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const thisMonth = monthKey(new Date());

  if (!walletReady) return (
    <div><PageHeader title="บัญชีของฉัน" back />
      <Empty title="ยังไม่ได้เปิดระบบหลายบัญชี" text="สำรองข้อมูลในหน้าตั้งค่าก่อน แล้วรันไฟล์ migration_005.sql ใน Supabase > SQL Editor หนึ่งครั้ง รายการเดิมจะอยู่ในบัญชีหลักทั้งหมด ยอดไม่เปลี่ยน" />
    </div>
  );
  const active = data.wallets.filter((w) => !w.archived), archived = data.wallets.filter((w) => w.archived);
  const total = [...bal.values()].reduce((a, v) => a + v, 0);
  const name = (id: string) => data.wallets.find((w) => w.id === id)?.name ?? 'บัญชีที่ถูกลบ';

  return (
    <div className="space-y-4">
      <PageHeader title="บัญชีของฉัน" back right={<Button variant="soft" className="h-10 px-3 text-sm" onClick={() => setEdit({ open: true, w: null })}><Plus size={16} />เพิ่มบัญชี</Button>} />
      <Card className="balance-card">
        <p className="text-sm opacity-80">เงินรวมทุกบัญชี</p>
        <p className="num mt-1 text-3xl font-bold"><Money value={total} /> <span className="text-base font-medium opacity-70">บาท</span></p>
        <p className="mt-1 text-xs opacity-70">ไม่รวมเงินออมในเป้าหมาย และหนี้สินแยกต่างหาก</p>
      </Card>
      <div className="space-y-2">
        {active.map((w) => {
          const isOpen = openId === w.id;
          const mine = data.transactions.filter((t) => t.wallet_id === w.id || (!t.wallet_id && w.is_default));
          const mt = mine.filter((t) => txMonthKey(t.occurred_at) === thisMonth);
          const inc = mt.filter((t) => t.type === 'income').reduce((x, t) => x + Number(t.amount), 0), out = mt.filter((t) => t.type === 'expense').reduce((x, t) => x + Number(t.amount), 0);
          return (
            <div key={w.id} className={clsx('neon overflow-hidden transition-shadow', isOpen && 'ring-2 ring-brand-400/50')}>
              <button onClick={() => setOpenId(isOpen ? null : w.id)} aria-expanded={isOpen} className="press flex w-full items-center gap-3 p-4 text-left">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300"><KindIcon kind={w.kind} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{w.name}{w.is_default && <span className="ml-2 rounded-full bg-brand-500/10 px-2 py-0.5 text-[11px] text-brand-700 dark:text-brand-300">หลัก</span>}</span><span className="block text-xs text-neutral-500">{KIND_LABEL[w.kind]}</span></span>
                <Money value={bal.get(w.id) ?? 0} className={clsx('num font-semibold', (bal.get(w.id) ?? 0) < 0 && 'text-rose-600')} />
                <ChevronDown size={18} className={clsx('flex-none text-neutral-400 transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="border-t border-black/5 px-4 pb-4 pt-3 dark:border-white/10">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-2xl bg-emerald-500/10 p-2.5"><p className="text-xs text-neutral-500">เข้าเดือนนี้</p><p className="num font-bold text-emerald-600 dark:text-emerald-300"><Money value={inc} /></p></div>
                    <div className="rounded-2xl bg-orange-500/10 p-2.5"><p className="text-xs text-neutral-500">ออกเดือนนี้</p><p className="num font-bold text-orange-600 dark:text-orange-300"><Money value={out} /></p></div>
                  </div>
                  {mine.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {mine.slice(0, 3).map((t) => <li key={t.id} className="flex justify-between gap-2"><span className="min-w-0 truncate text-neutral-600 dark:text-neutral-300">{fmtDate(t.occurred_at, { day: 'numeric', month: 'short' })} · {t.note || (t.type === 'income' ? 'รายรับ' : 'รายจ่าย')}</span><Money value={t.type === 'income' ? Number(t.amount) : -Number(t.amount)} sign className={clsx('num flex-none font-semibold', t.type === 'income' ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300')} /></li>)}
                    </ul>
                  ) : <p className="mt-3 text-center text-sm text-neutral-500">ยังไม่มีรายการในบัญชีนี้</p>}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button variant="soft" className="h-10 text-sm" onClick={() => setEdit({ open: true, w })}><Pencil size={15} />แก้ไขบัญชี</Button>
                    <Button variant="ghost" className="h-10 text-sm" disabled={active.length < 2} onClick={() => setTr({ open: true, t: null })}><ArrowRightLeft size={15} />โอนเงิน</Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {archived.length > 0 && <button className="text-sm text-neutral-500" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'ซ่อน' : 'ดู'}บัญชีที่เก็บแล้ว ({archived.length})</button>}
      {showArchived && archived.map((w) => <div key={w.id} className="flex items-center justify-between rounded-2xl px-4 py-2 text-sm text-neutral-500"><span>{w.name}</span><button onClick={() => setEdit({ open: true, w })}>แก้ไข</button></div>)}

      <Button block variant="soft" disabled={active.length < 2} onClick={() => setTr({ open: true, t: null })}><ArrowRightLeft size={18} />โอนระหว่างบัญชี</Button>
      {active.length < 2 && <p className="-mt-2 text-center text-xs text-neutral-500">เพิ่มบัญชีอย่างน้อย 2 บัญชีก่อนโอน</p>}

      {data.walletTransfers.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">ประวัติการโอน</h2>
          <ul className="divide-y divide-black/5 dark:divide-white/5">
            {data.walletTransfers.slice(0, 30).map((t) => (
              <li key={t.id}><button className="flex w-full items-center gap-2 py-2.5 text-left" onClick={() => setTr({ open: true, t })}>
                <span className="min-w-0 flex-1 text-sm"><span className="block truncate">{name(t.from_wallet_id)} → {name(t.to_wallet_id)}</span><span className="text-xs text-neutral-500">{fmtDate(t.occurred_at, { day: 'numeric', month: 'short', year: 'numeric' })}{t.note ? ` · ${t.note}` : ''}</span></span>
                <Money value={t.amount} className="num font-semibold" />
              </button></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">การโอนย้ายเงินระหว่างบัญชีของคุณเอง ไม่นับเป็นรายรับหรือรายจ่าย</p>
        </Card>
      )}
      <WalletForm open={edit.open} initial={edit.w} balance={edit.w ? bal.get(edit.w.id) ?? 0 : 0} onClose={() => setEdit({ open: false, w: null })} />
      <TransferForm open={tr.open} initial={tr.t} onClose={() => setTr({ open: false, t: null })} />
    </div>
  );
}

function WalletForm({ open, initial, balance, onClose }: { open: boolean; initial: Wallet | null; balance: number; onClose: () => void }) {
  const { data, create, update, remove } = useData();
  const { busy, err, setErr, run } = useSave();
  const [name, setName] = useState(''), [kind, setKind] = useState<WalletKind>('bank'), [opening, setOpening] = useState('');
  const [key, setKey] = useState('');
  if (open && key !== (initial?.id ?? 'new')) { setKey(initial?.id ?? 'new'); setName(initial?.name ?? ''); setKind(initial?.kind ?? 'bank'); setOpening(initial ? String(initial.opening_balance) : ''); setErr(null); }
  if (!open && key) setKey('');
  const used = initial && (data.transactions.some((t) => t.wallet_id === initial.id) || data.debtPayments.some((t) => t.wallet_id === initial.id) || data.savingsTx.some((t) => t.wallet_id === initial.id) || data.walletTransfers.some((t) => t.from_wallet_id === initial.id || t.to_wallet_id === initial.id));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr('กรุณาตั้งชื่อบัญชี');
    if (data.wallets.some((w) => w.name === n && w.id !== initial?.id)) return setErr('มีบัญชีชื่อนี้แล้ว');
    const o = opening.trim() ? parseAmount(opening) : 0;
    if (!Number.isFinite(o) || Math.abs(o) > 1e11) return setErr('ยอดยกมาไม่ถูกต้อง');
    const row = { name: n, kind, opening_balance: Math.round(o * 100) / 100 };
    if (await run(() => (initial ? update('wallets', initial.id, row) : create('wallets', { ...row, sort_order: data.wallets.length })), initial ? 'แก้ไขบัญชีแล้ว' : 'เพิ่มบัญชีแล้ว')) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขบัญชี' : 'เพิ่มบัญชี'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อบัญชี"><Input value={name} maxLength={60} placeholder="เช่น SCB ออมทรัพย์, กระเป๋าเงินสด" onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="ประเภท"><Seg value={kind} onChange={setKind} options={(Object.keys(KIND_LABEL) as WalletKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} /></Field>
        <Field label="ยอดยกมา (บาท)" hint="เงินที่มีอยู่ในบัญชีนี้ก่อนเริ่มจดในแอป ไม่นับเป็นรายรับ"><Input inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" /></Field>
        {initial && <p className="text-sm text-neutral-500">ยอดปัจจุบัน: <b className="num">{money(balance)}</b> บาท</p>}
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && !initial.is_default && (used
            ? <Button type="button" variant="ghost" className="flex-1" loading={busy} onClick={() => run(() => update('wallets', initial.id, { archived: !initial.archived }), initial.archived ? 'นำบัญชีกลับมาแล้ว' : 'เก็บบัญชีแล้ว').then((ok) => ok && onClose())}><Archive size={16} />{initial.archived ? 'นำกลับมา' : 'เก็บบัญชี'}</Button>
            : <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('wallets', initial.id), 'ลบบัญชีแล้ว')) onClose(); }}>ลบบัญชี</ConfirmButton>)}
          <Button className="flex-[2]" loading={busy}><Pencil size={16} />บันทึก</Button>
        </div>
        {initial?.is_default && <p className="text-xs text-neutral-500">บัญชีหลักลบหรือเก็บไม่ได้ รายการที่ไม่ได้เลือกบัญชีจะเข้าบัญชีนี้</p>}
        {initial && !initial.is_default && used && <p className="text-xs text-neutral-500">บัญชีนี้มีรายการแล้วจึงลบไม่ได้ เก็บบัญชีได้ ยอดและประวัติยังอยู่ครบ</p>}
      </form>
    </Sheet>
  );
}

function TransferForm({ open, initial, onClose }: { open: boolean; initial: WalletTransfer | null; onClose: () => void }) {
  const { data, create, update, remove } = useData();
  const { busy, err, setErr, run } = useSave();
  const bal = useMemo(() => walletBalances(data), [data]);
  const ws = data.wallets.filter((w) => !w.archived || w.id === initial?.from_wallet_id || w.id === initial?.to_wallet_id);
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [amount, setAmount] = useState(''), [when, setWhen] = useState(''), [note, setNote] = useState('');
  const [ref, setRef] = useState(uuid()), [key, setKey] = useState('');
  if (open && key !== (initial?.id ?? 'new')) {
    setKey(initial?.id ?? 'new');
    const def = defaultWalletId(data);
    setFrom(initial?.from_wallet_id ?? def); setTo(initial?.to_wallet_id ?? ws.find((w) => w.id !== def)?.id ?? '');
    setAmount(initial ? String(initial.amount) : ''); setWhen(toLocalInput(initial?.occurred_at ?? new Date())); setNote(initial?.note ?? ''); setRef(uuid()); setErr(null);
  }
  if (!open && key) setKey('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount), d = new Date(when);
    if (!from || !to) return setErr('เลือกบัญชีต้นทางและปลายทาง');
    if (from === to) return setErr('บัญชีต้นทางและปลายทางต้องไม่ใช่บัญชีเดียวกัน');
    if (!(a > 0)) return setErr('กรุณาใส่จำนวนเงินมากกว่า 0');
    if (isNaN(d.getTime())) return setErr('กรุณาเลือกวันที่');
    const row = { from_wallet_id: from, to_wallet_id: to, amount: Math.round(a * 100) / 100, occurred_at: d.toISOString(), note: note.trim() || null };
    if (await run(() => (initial ? update('walletTransfers', initial.id, row) : create('walletTransfers', { ...row, client_ref: ref })), initial ? 'แก้ไขการโอนแล้ว' : 'โอนแล้ว')) onClose();
  }
  const pick = (v: string, set: (s: string) => void, other: string) => (
    <div className="flex flex-wrap gap-2">{ws.map((w) => <button type="button" key={w.id} disabled={w.id === other} onClick={() => set(w.id)} className={clsx('press rounded-2xl px-3 py-2 text-sm ring-1 disabled:opacity-30', v === w.id ? 'bg-brand-600 text-white ring-brand-600' : 'ring-black/10 dark:ring-white/10')}>{w.name}<span className="ml-1 text-xs opacity-70">{money(bal.get(w.id) ?? 0)}</span></button>)}</div>
  );
  const fromBal = bal.get(from) ?? 0, a = parseAmount(amount) || 0;
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขการโอน' : 'โอนระหว่างบัญชี'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="จากบัญชี">{pick(from, setFrom, to)}</Field>
        <Field label="ไปบัญชี">{pick(to, setTo, from)}</Field>
        <Field label="จำนวนเงิน (บาท)"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="text-xl font-bold" /></Field>
        {!initial && a > fromBal && <p className="text-xs text-amber-600">ยอดในบัญชีต้นทางมี {money(fromBal)} บาท โอนแล้วจะติดลบ</p>}
        <Field label="วันที่"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label="หมายเหตุ"><Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></Field>
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { if (await run(() => remove('walletTransfers', initial.id), 'ลบการโอนแล้ว')) onClose(); }}>ลบ</ConfirmButton>}
          <Button className="flex-[2]" loading={busy}><ArrowRightLeft size={16} />{initial ? 'บันทึก' : 'โอน'}</Button>
        </div>
        <p className="text-xs text-neutral-500">การโอนไม่นับเป็นรายรับหรือรายจ่าย ยอดรวมทุกบัญชีจะเท่าเดิม</p>
      </form>
    </Sheet>
  );
}
