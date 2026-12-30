import { useEffect, useRef, useState } from 'react';
import { FileText, ImagePlus, Loader2, Send, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, PageHeader } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { supabase } from '../lib/supabase';
import { sget, sset } from '../lib/security';
import { money, todayKey, uuid } from '../lib/format';
import { tap } from '../lib/haptics';

interface Proposal { type: 'expense' | 'income'; amount: number; date?: string; category?: string; note?: string; ref: string; saved?: boolean }
interface Msg { role: 'user' | 'model'; text: string; file?: string; proposals?: Proposal[] }
const SUGGEST = ['เดือนนี้ใช้เงินไปกับอะไรเยอะสุด', 'ควรโปะหนี้ก้อนไหนก่อน', 'อีกกี่เดือนถึงเป้าหมายเงินออม', 'ช่วยวางงบเดือนหน้าให้หน่อย'];
const MAX_PDF = 7 * 1024 * 1024;

async function toPayload(f: File): Promise<{ mime: string; data: string }> {
  let blob: Blob = f, mime = f.type;
  if (f.type.startsWith('image/')) {
    const img = await createImageBitmap(f).catch(() => null);
    if (img) {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b || f), 'image/jpeg', 0.85)); mime = 'image/jpeg';
    }
  } else if (f.type !== 'application/pdf') throw new Error('รองรับเฉพาะรูปภาพหรือ PDF');
  if (blob.size > MAX_PDF) throw new Error('ไฟล์ใหญ่เกิน 7 MB');
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { mime, data: btoa(bin) };
}

const ERR: Record<string, string> = {
  no_key: 'ยังไม่ได้ใส่คีย์ Gemini ใน Supabase ดูขั้นตอนใน README หัวข้อผู้ช่วย AI',
  quota: 'ใช้โควตาฟรีของ Gemini หมดแล้วชั่วคราว ลองใหม่ภายหลัง',
  auth: 'กรุณาเข้าสู่ระบบใหม่',
};

/** ผู้ช่วย AI: ตอบจากข้อมูลจริงในบัญชี อ่านรูป/PDF และเสนอรายการให้ผู้ใช้กดยืนยันเอง */
export function Assistant() {
  const { data, create } = useData();
  const { toast } = useUi();
  const [ok, setOk] = useState<boolean | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { void sget('ai_ok').then((v) => setOk(v === '1')); }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  async function send(t = text) {
    const q = t.trim() || (file ? 'ช่วยอ่านไฟล์นี้ให้หน่อย' : '');
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', text: q, file: file?.name }];
    setMsgs(next); setText(''); setBusy(true);
    try {
      const payload = file ? await toPayload(file) : null;
      setFile(null);
      const { data: r, error } = await supabase.functions.invoke('ai-chat', { body: { messages: next.map((m) => ({ role: m.role, text: m.text })), file: payload } });
      let code = (r as { error?: string } | null)?.error;
      if (error) {
        const ctx = (error as { context?: Response }).context;
        try { code = (await ctx?.json())?.error ?? code; } catch { /* ignore */ }
        if (!code) code = /not found|404|Failed to send/i.test(error.message) ? 'no_func' : 'fail';
      }
      if (code) throw new Error(ERR[code] ?? (code === 'no_func' ? 'ยังไม่ได้ติดตั้งผู้ช่วย AI ใน Supabase ดูขั้นตอนใน README หัวข้อผู้ช่วย AI' : 'ผู้ช่วย AI ตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง'));
      const res = r as { reply: string; proposals: Omit<Proposal, 'ref'>[] };
      setMsgs((m) => [...m, { role: 'model', text: res.reply, proposals: (res.proposals ?? []).map((p) => ({ ...p, ref: uuid() })) }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'model', text: e instanceof Error ? e.message : 'เกิดข้อผิดพลาด' }]);
    } finally { setBusy(false); }
  }

  async function save(mi: number, pi: number) {
    const p = msgs[mi].proposals![pi];
    const cats = p.type === 'income' ? data.incomeCategories : data.expenseCategories;
    const c = p.category ? cats.find((x) => x.name === p.category) ?? cats.find((x) => p.category!.includes(x.name) || x.name.includes(p.category!)) : undefined;
    const date = p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) && p.date <= todayKey() ? p.date : todayKey();
    try {
      await create('transactions', {
        type: p.type, amount: Math.round(Number(p.amount) * 100) / 100, occurred_at: new Date(`${date}T12:00:00`).toISOString(), note: (p.note ?? '').slice(0, 200) || null,
        income_category_id: p.type === 'income' ? c?.id ?? null : null, expense_category_id: p.type === 'expense' ? c?.id ?? null : null, receipt_path: null, client_ref: p.ref,
      });
      tap(); toast('บันทึกรายการแล้ว');
    } catch (e) {
      if (!/duplicate|23505/i.test(String((e as { message?: string })?.message ?? e))) { toast('บันทึกไม่สำเร็จ', 'err'); return; }
      toast('รายการนี้บันทึกไปแล้ว');
    }
    setMsgs((m) => m.map((x, i) => (i !== mi ? x : { ...x, proposals: x.proposals!.map((y, j) => (j === pi ? { ...y, saved: true } : y)) })));
  }

  if (ok === null) return null;
  if (!ok) return (
    <div className="space-y-4">
      <PageHeader title="ผู้ช่วย AI" back />
      <Card className="space-y-3 text-center">
        <Mascot mood="happy" size={110} spot="assistant" className="mx-auto" />
        <p className="font-round text-xl font-semibold">ผู้ช่วย AI ตอบเรื่องเงินของคุณ</p>
        <p className="text-sm text-neutral-500">ถามจากข้อมูลจริงในแอป แนบรูปใบเสร็จหรือ PDF ให้อ่านได้ ถ้าเจอรายการ จะเสนอให้คุณกดยืนยันก่อนบันทึก</p>
        <p className="rounded-2xl bg-amber-50 p-3 text-left text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">ตอนคุยกับ AI แอปจะส่งสรุปข้อมูลการเงินของคุณ คำถาม และไฟล์ที่แนบไปที่ Google Gemini โควตาฟรีของ Google อาจนำข้อมูลไปใช้ปรับปรุงบริการได้ ไม่ควรแนบเอกสารที่มีเลขบัตรประชาชนหรือเลขบัญชี คำตอบของ AI อาจผิดได้ ควรตรวจก่อนใช้</p>
        <Button block onClick={() => { void sset('ai_ok', '1'); setOk(true); }}>เข้าใจแล้ว เริ่มใช้</Button>
      </Card>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-10rem)] flex-col">
      <PageHeader title="ผู้ช่วย AI" back />
      <div className="flex-1 space-y-3 pb-40">
        {!msgs.length && (
          <div className="py-4 text-center">
            <Mascot mood="cheer" size={96} spot="assistant" className="mx-auto" />
            <p className="mt-2 text-sm text-neutral-500">ถามอะไรก็ได้เกี่ยวกับเงินของคุณ</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">{SUGGEST.map((s) => <button key={s} onClick={() => send(s)} className="press rounded-full bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-black/5 dark:bg-ink-800 dark:ring-white/10">{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex animate-rise ${m.role === 'user' ? 'justify-end' : 'justify-start gap-2'}`}>
            {m.role === 'model' && <Mascot mood="happy" size={34} still wallet={false} spot="assistant" className="mt-1 flex-none" />}
            <div className={`max-w-[85%] rounded-3xl px-4 py-2.5 text-[15px] ${m.role === 'user' ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md bg-white shadow-sm ring-1 ring-black/5 dark:bg-ink-800 dark:ring-white/10'}`}>
              {m.file && <p className="mb-1 flex items-center gap-1 text-xs opacity-80"><FileText size={13} />{m.file}</p>}
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.proposals?.map((p, j) => (
                <div key={p.ref} className="mt-2 flex items-center gap-2 rounded-2xl bg-cream-100 p-2.5 text-neutral-800 dark:bg-ink-700 dark:text-neutral-100">
                  <span className="min-w-0 flex-1 text-sm"><b>{p.type === 'income' ? 'รายรับ' : 'รายจ่าย'} {money(p.amount)} บาท</b><span className="block truncate text-xs text-neutral-500">{[p.category, p.note, p.date].filter(Boolean).join(' · ')}</span></span>
                  <Button className="h-9 px-3 text-sm" variant={p.saved ? 'ghost' : 'primary'} disabled={p.saved} onClick={() => save(i, j)}>{p.saved ? 'บันทึกแล้ว' : 'บันทึก'}</Button>
                </div>
              ))}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-neutral-500"><Loader2 size={16} className="animate-spin" />กำลังคิด…</div>}
        <div ref={end} />
      </div>
      <div className="fixed inset-x-0 bottom-[calc(5.2rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:pl-64 lg:pr-8">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-2 shadow-lg ring-1 ring-black/5 dark:bg-ink-850 dark:ring-white/10">
          {file && <div className="mb-2 flex items-center gap-2 rounded-2xl bg-cream-100 px-3 py-1.5 text-sm dark:bg-ink-700"><FileText size={15} /><span className="min-w-0 flex-1 truncate">{file.name}</span><button onClick={() => setFile(null)} aria-label="เอาไฟล์ออก"><X size={16} /></button></div>}
          <div className="flex items-end gap-2">
            <button onClick={() => pick.current?.click()} className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-black/5 dark:bg-white/10" aria-label="แนบรูปหรือ PDF"><ImagePlus size={20} /></button>
            <input ref={pick} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder="พิมพ์คำถาม…" className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl bg-transparent px-2 py-2.5 outline-none" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} />
            <button onClick={() => send()} disabled={busy || (!text.trim() && !file)} className="chunky grid h-11 w-11 flex-none place-items-center rounded-2xl bg-brand-500 text-white disabled:opacity-40" aria-label="ส่ง"><Send size={18} /></button>
          </div>
        </div>
        <p className="mx-auto mt-1 max-w-2xl text-center text-[11px] text-neutral-400">AI อาจตอบผิดได้ ไม่ได้บันทึกบทสนทนาไว้</p>
      </div>
    </div>
  );
}
