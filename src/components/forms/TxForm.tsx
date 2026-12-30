import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { WalletPicker, defaultWalletId, walletField } from '../WalletPicker';
import { txMonthKey } from '../../lib/calc';
import { warn as warnHaptic } from '../../lib/haptics';
import { Check, ImagePlus, Loader2, Mic, Repeat, ScanLine, Star, Trash2 } from 'lucide-react';
import { Button, ConfirmButton, ErrorText, Field, Input, MoneyInput, Seg, Sheet, Textarea } from '../ui';
import { CatIcon } from '../CatIcon';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import { useUi } from '../../context/UiContext';
import { clsx, money, parseAmount, toLocalInput, uuid } from '../../lib/format';
import { parseQuick, parseReceipt } from '../../lib/quickParse';
import type { QuickEntry, Transaction, TxType } from '../../lib/types';
import { deleteReceipt, receiptUrl, uploadReceipt } from '../../services/receipts';
import { useSave } from './useSave';

export interface TxPrefill { amount?: number; categoryId?: string | null; note?: string }

type SR = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onerror: () => void; onend: () => void; start: () => void; stop: () => void };
const SpeechRec = (typeof window !== 'undefined' && ((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => SR) | undefined;

/** จำหมวดหมู่และบัญชีที่ใช้ล่าสุด (เก็บในเครื่อง) ครั้งหน้าเลือกไว้ให้เลย */
const lastUsed = (k: string): string | null => { try { return localStorage.getItem(`mf_last_${k}`); } catch { return null; } };
const saveLastUsed = (k: string, v: string) => { try { localStorage.setItem(`mf_last_${k}`, v); } catch { /* ignore */ } };

export function TxForm({ open, onClose, initial, presetType = 'expense', prefill }: { open: boolean; onClose: () => void; initial?: Transaction | null; presetType?: TxType; prefill?: TxPrefill | null }) {
  const { data, quickReady, walletReady, create, update, remove } = useData();
  const { user } = useAuth();
  const { toast } = useUi();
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
  const [wallet, setWallet] = useState('');
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [say, setSay] = useState('');
  const [listening, setListening] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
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
    setCat((t ? (t.type === 'income' ? t.income_category_id : t.expense_category_id) : prefill?.categoryId ?? lastUsed(`cat_${presetType}`)) ?? '');
    setWhen(toLocalInput(t?.occurred_at ?? new Date()));
    setNote(t?.note ?? prefill?.note ?? '');
    setFile(null);
    setReceipt(t?.receipt_path ?? null);
    setPreview(null);
    setRef(uuid());
    const lw = lastUsed('wallet');
    setWallet(t?.wallet_id ?? (lw && data.wallets.some((w) => w.id === lw && !w.archived) ? lw : defaultWalletId(data)));
    setErr(null);
    setSay(''); setScanNote(null); setFav(false);
    if (t?.receipt_path) receiptUrl(t.receipt_path).then(setPreview).catch(() => setPreview(null));
  }, [open, initial, presetType, prefill, setErr]);

  const cats = type === 'income' ? data.incomeCategories : data.expenseCategories;
  useEffect(() => {
    if (open && !cats.some((c) => c.id === cat)) { const l = lastUsed(`cat_${type}`); setCat(l && cats.some((c) => c.id === l) ? l : cats[0]?.id ?? ''); }
  }, [type, cats, cat, open]);

  const favs = useMemo(() => data.quickEntries.filter((q) => q.type === type), [data.quickEntries, type]);
  const bills = useMemo(() => (type === 'expense' ? data.bills.filter((b) => b.active) : []), [data.bills, type]);

  function pickQuick(q: QuickEntry) {
    setType(q.type);
    if (q.amount) setAmount(String(q.amount));
    const c = q.type === 'income' ? q.income_category_id : q.expense_category_id;
    if (c) setCat(c);
    setNote(q.note ?? q.name);
  }

  function applySay(text: string) {
    const g = parseQuick(text, { income: data.incomeCategories.map((c) => c.name), expense: data.expenseCategories.map((c) => c.name) });
    setType(g.type);
    if (g.amount) setAmount(String(g.amount));
    const list = g.type === 'income' ? data.incomeCategories : data.expenseCategories;
    const c = list.find((x) => x.name === g.categoryName);
    if (c) setCat(c.id);
    if (g.note) setNote(g.note);
    if (!g.amount) setErr('ไม่เจอจำนวนเงินในข้อความ กรุณาใส่เอง');
    else setErr(null);
  }

  function listen() {
    if (!SpeechRec) return;
    const r = new SpeechRec();
    r.lang = 'th-TH'; r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ''; setSay(t); applySay(t); };
    r.onerror = () => toast('ฟังเสียงไม่สำเร็จ ลองพิมพ์แทน', 'err');
    r.onend = () => setListening(false);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  }

  async function scanReceipt(f: File) {
    setScanning(true); setScanNote(null);
    try {
      const { readDocuments } = await import('../../lib/scanRead');
      const r = await readDocuments([f], () => {});
      const g = parseReceipt(r.lines);
      setType('expense');
      setFile(f);
      if (g.total) setAmount(String(g.total));
      if (g.date) setWhen(`${g.date}T${toLocalInput(new Date()).slice(11)}`);
      if (g.shop && !note) setNote(g.shop);
      setScanNote(!g.total ? 'อ่านยอดรวมไม่พบ กรุณาใส่จำนวนเงินเอง แนบรูปใบเสร็จไว้แล้ว'
        : g.totalSure ? `อ่านยอดรวมได้ ${money(g.total)} บาท โปรดเทียบกับใบเสร็จ`
        : `ยอด ${money(g.total)} บาท อ่านไม่ชัด โปรดตรวจให้แน่ใจ`);
    } catch {
      setScanNote('อ่านใบเสร็จไม่สำเร็จ กรอกเองได้ แนบรูปไว้แล้ว');
      setFile(f);
    } finally { setScanning(false); }
  }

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
        ...walletField(walletReady, wallet),
      };
      if (initial) {
        await update('transactions', initial.id, row);
        if (initial.receipt_path && initial.receipt_path !== receipt_path) await deleteReceipt(initial.receipt_path);
      } else await create('transactions', { ...row, client_ref: ref });
      if (fav && !initial) {
        const name = (note.trim() || cats.find((c) => c.id === cat)?.name || 'รายการโปรด').slice(0, 60);
        if (!data.quickEntries.some((q) => q.type === type && q.name === name))
          await create('quickEntries', { name, type, amount: a, note: note.trim() || null, income_category_id: row.income_category_id, expense_category_id: row.expense_category_id, sort_order: data.quickEntries.length }).catch(() => toast('บันทึกรายการแล้ว แต่เพิ่มเป็นรายการโปรดไม่สำเร็จ', 'err'));
      }
    }, initial ? 'แก้ไขรายการแล้ว' : `บันทึก${type === 'income' ? 'รายรับ' : 'รายจ่าย'} ${money(a)} บาทแล้ว`);
    if (ok) {
      onClose();
      if (!initial) { saveLastUsed(`cat_${type}`, cat); if (walletReady && wallet) saveLastUsed('wallet', wallet); }
      // เตือนการใช้เงิน: รายจ่ายนี้ทำให้งบเดือนนั้นเกินหรือใกล้หมด
      if (type === 'expense' && !initial) {
        const m = txMonthKey(d.toISOString());
        const spentBefore = (catId: string | null) => data.transactions.filter((t) => t.type === 'expense' && txMonthKey(t.occurred_at) === m && (catId === null || t.expense_category_id === catId)).reduce((x, t) => x + Number(t.amount), 0);
        for (const b of data.budgets.filter((b) => b.month.slice(0, 7) === m && (b.expense_category_id === null || b.expense_category_id === cat))) {
          const after = spentBefore(b.expense_category_id) + a, lim = Number(b.amount);
          const nm = b.expense_category_id ? cats.find((c) => c.id === b.expense_category_id)?.name ?? 'หมวดนี้' : 'งบรวม';
          if (after > lim) { warnHaptic(); setTimeout(() => toast(`${nm} เกินงบแล้ว ${money(after - lim)} บาท`, 'warn'), 900); break; }
          if (after >= lim * (b.alert_percent / 100)) { setTimeout(() => toast(`${nm} ใช้ไป ${Math.round((after / lim) * 100)}% ของงบ เหลือ ${money(lim - after)} บาท`, 'warn'), 900); break; }
        }
      }
    }
  }

  const chip = 'press flex h-10 flex-none items-center gap-1.5 rounded-full border border-[#efe7d6] bg-white px-3.5 text-sm font-medium dark:border-white/10 dark:bg-ink-700';
  return (
    <Sheet open={open} onClose={onClose} title={initial ? 'แก้ไขรายการ' : 'เพิ่มรายการ'}>
      <form onSubmit={submit} className="space-y-4">
        <Seg value={type} onChange={setType} options={[{ value: 'expense', label: 'รายจ่าย' }, { value: 'income', label: 'รายรับ' }]} />

        {!initial && (favs.length > 0 || bills.length > 0) && (
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            {favs.map((q) => <button type="button" key={q.id} onClick={() => pickQuick(q)} className={chip}><Star size={14} className="text-amber-500" />{q.name}{q.amount ? <span className="text-neutral-400">{money(q.amount)}</span> : null}</button>)}
            {bills.map((b) => <button type="button" key={b.id} onClick={() => { setAmount(b.amount ? String(b.amount) : ''); if (b.expense_category_id) setCat(b.expense_category_id); setNote(b.name); }} className={chip}><Repeat size={14} className="text-sky-500" />{b.name}</button>)}
          </div>
        )}

        {!initial && (
          <div className="rounded-2xl bg-brand-50 p-3 dark:bg-brand-500/10">
            <div className="flex gap-2">
              <Input value={say} onChange={(e) => setSay(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applySay(say); } }} placeholder="พิมพ์หรือพูด เช่น ค่ากาแฟ 65" className="bg-white dark:bg-ink-800" />
              {SpeechRec && <button type="button" onClick={listen} className={clsx('grid h-12 w-12 flex-none place-items-center rounded-2xl', listening ? 'bg-rose-500 text-white' : 'bg-white text-brand-600 dark:bg-ink-800')} aria-label="พูดเพื่อบันทึก"><Mic size={20} className={listening ? 'animate-pulse' : ''} /></button>}
              <button type="button" onClick={() => applySay(say)} disabled={!say.trim()} className="h-12 flex-none rounded-2xl bg-brand-500 px-4 text-sm font-semibold text-white disabled:opacity-40">ใช้</button>
            </div>
            <p className="mt-1.5 text-xs text-neutral-500">{SpeechRec ? 'แตะไมค์แล้วพูด ระบบจะเติมจำนวนเงินและหมวดให้' : 'ถ้าจะพูด แตะไมค์บนคีย์บอร์ดของมือถือ แล้วกด ใช้'}</p>
          </div>
        )}

        <Field label="จำนวนเงิน (บาท)"><MoneyInput value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus={false} /></Field>

        <div>
          <span className="mb-2 block text-sm text-neutral-500">หมวดหมู่</span>
          <div className="grid grid-cols-4 gap-2">
            {cats.map((c) => (
              <button type="button" key={c.id} onClick={() => setCat(c.id)} aria-pressed={cat === c.id}
                className={clsx('press flex flex-col items-center gap-1 rounded-2xl border p-2 text-center text-[11px] leading-tight', cat === c.id ? 'border-brand-500 bg-brand-50 font-semibold dark:bg-brand-500/15' : 'border-transparent bg-cream-50 dark:bg-ink-700')}>
                <CatIcon name={c.name} income={type === 'income'} size={36} />
                <span className="line-clamp-2">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        <Field label="วันที่และเวลา"><Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <WalletPicker value={wallet} onChange={setWallet} label={type === 'income' ? 'เงินเข้าบัญชี' : 'จ่ายจากบัญชี'} />
        <Field label="หมายเหตุ (ไม่ใส่ก็ได้)"><Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>

        {type === 'expense' && (
          <div>
            <span className="mb-1 block text-sm text-neutral-500">ใบเสร็จ (ไม่ใส่ก็ได้)</span>
            {(preview || file) && (receipt || file) ? (
              <div className="relative">
                <img src={(file ? fileUrl : preview) ?? ''} alt="ใบเสร็จ" className="max-h-56 w-full rounded-2xl bg-black/5 object-contain" />
                <button type="button" onClick={() => { setFile(null); setReceipt(null); setPreview(null); setScanNote(null); }} className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white" aria-label="เอารูปออก"><Trash2 size={18} /></button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className="press flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-sky-50 font-medium text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                  {scanning ? <Loader2 size={20} className="animate-spin" /> : <ScanLine size={20} />}{scanning ? 'กำลังอ่าน…' : 'สแกนใบเสร็จ'}
                  <input type="file" accept="image/*" className="hidden" disabled={scanning} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void scanReceipt(f); }} />
                </label>
                <label className="press flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-black/15 text-neutral-500 dark:border-white/20">
                  <ImagePlus size={20} />แนบรูปอย่างเดียว
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </label>
              </div>
            )}
            {scanNote && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">{scanNote}</p>}
          </div>
        )}

        {!initial && quickReady && (
          <label className="flex items-center gap-3 rounded-2xl bg-cream-50 px-3 py-3 text-sm dark:bg-ink-700">
            <input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} className="h-5 w-5 accent-brand-500" />
            <Star size={16} className="text-amber-500" />เก็บเป็นรายการโปรด ครั้งหน้าแตะครั้งเดียว
          </label>
        )}
        <ErrorText>{err}</ErrorText>
        <div className="flex gap-2">
          {initial && <ConfirmButton className="flex-1" onConfirm={async () => { const ok = await run(async () => { await remove('transactions', initial.id); if (initial.receipt_path) await deleteReceipt(initial.receipt_path); }, 'ลบรายการแล้ว'); if (ok) onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" loading={busy} className="flex-[2]"><Check size={18} />บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}
