import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, FileText, ImagePlus, Loader2, Plus, ScanLine, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, ErrorText, Field, Input, PageHeader, Select } from '../components/ui';
import { DEBT_TYPES } from '../components/forms/DebtForms';
import { readDocuments } from '../lib/scanRead';
import { extractFields, extractSchedule, rowProblem, type ColKey, type FieldStatus, type ScanFields } from '../lib/scanParse';
import { clsx, parseAmount, round2, todayKey } from '../lib/format';
import { supabase, thaiError } from '../lib/supabase';
import { uploadDebtDoc } from '../services/debtDocs';
import type { Debt } from '../lib/types';

type Row = { key: number; no: string; due: string; principal: string; interest: string; total: string; balance: string; flag: string | null };
const COLS: { k: ColKey; label: string }[] = [{ k: 'principal', label: 'เงินต้น' }, { k: 'interest', label: 'ดอกเบี้ย' }, { k: 'total', label: 'ยอดรวมงวด' }, { k: 'balance', label: 'คงเหลือ' }, { k: 'skip', label: 'ไม่ใช้' }];
const s = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));

export function DebtScan() {
  const { user } = useAuth();
  const { data, gameReady, create, reload } = useData();
  const { toast, celebrate } = useUi();
  const nav = useNavigate();
  const [files, setFiles] = useState<File[]>([]);
  const [step, setStep] = useState<'pick' | 'reading' | 'review'>('pick');
  const [prog, setProg] = useState({ msg: '', pct: 0 });
  const [err, setErr] = useState<string | null>(null);
  const [raw, setRaw] = useState<{ text: string; conf: number }[]>([]);
  const [usedOcr, setUsedOcr] = useState(false);
  const [status, setStatus] = useState<Record<string, FieldStatus>>({});
  const [f, setF] = useState({ lender: '', type: DEBT_TYPES[DEBT_TYPES.length - 1], principal: '', remaining: '', rate: '', term: '', installment: '', dueDay: '' });
  const [cells, setCells] = useState<{ no: number; due: string | null; cells: number[]; conf: number }[]>([]);
  const [cols, setCols] = useState<ColKey[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const blocked = !gameReady; // ตารางเอกสาร/งวดยังไม่ถูกสร้าง

  function addFiles(list: FileList | null) {
    if (!list) return;
    const ok = [...list].filter((x) => x.type.startsWith('image/') || x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
    if (ok.length < list.length) toast('บางไฟล์ไม่ใช่รูปหรือ PDF จึงข้ามไป', 'err');
    setFiles((a) => [...a, ...ok].slice(0, 15));
  }

  function buildRows(src: typeof cells, cs: ColKey[]): Row[] {
    return src.map((r, i) => {
      const get = (k: ColKey) => { const j = cs.indexOf(k); return j >= 0 && j < r.cells.length ? r.cells[j] : null; };
      const v = { principal: get('principal'), interest: get('interest'), total: get('total') };
      const flag = r.conf < 75 ? 'อ่านแถวนี้ไม่ชัด' : rowProblem(v) ?? (!r.due ? 'อ่านวันที่ไม่ได้' : null);
      return { key: i, no: String(r.no), due: r.due ?? '', principal: s(v.principal), interest: s(v.interest), total: s(v.total), balance: s(get('balance')), flag };
    });
  }

  async function read() {
    setErr(null); setStep('reading'); setProg({ msg: 'กำลังเตรียมตัวอ่าน…', pct: 0 });
    try {
      const r = await readDocuments(files, (msg, pct) => setProg({ msg, pct }));
      setRaw(r.lines); setUsedOcr(r.usedOcr);
      const fx: ScanFields = extractFields(r.lines);
      setStatus(Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, v.status])));
      setF({ lender: fx.lender.value ?? '', type: DEBT_TYPES[DEBT_TYPES.length - 1], principal: s(fx.principal.value), remaining: s(fx.remaining.value), rate: s(fx.rate.value), term: s(fx.term.value), installment: s(fx.installment.value), dueDay: s(fx.dueDay.value) });
      const sc = extractSchedule(r.lines);
      const c = sc.rows.map((x) => ({ no: x.no, due: x.due_date, cells: x.cells, conf: x.conf }));
      setCells(c); setCols(sc.cols); setRows(buildRows(c, sc.cols));
      if (!sc.headerFound && c.length) toast('ไม่เจอหัวตาราง กรุณาเลือกว่าแต่ละคอลัมน์คืออะไร', 'err');
      setConfirmed(false); setStep('review');
    } catch (e) {
      setErr('อ่านเอกสารไม่สำเร็จ: ' + (e instanceof Error ? e.message : String(e)));
      setStep('pick');
    }
  }

  const setCol = (i: number, k: ColKey) => { const n = [...cols]; n[i] = k; setCols(n); setRows(buildRows(cells, n)); };
  const setRow = (key: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [k]: v, flag: k === 'flag' ? v : r.flag } : r)));
  const width = Math.max(0, ...cells.map((c) => c.cells.length));

  const problems = useMemo(() => {
    const p: string[] = [];
    if (!f.lender.trim()) p.push('ชื่อผู้ให้สินเชื่อ');
    if (!(parseAmount(f.principal) > 0)) p.push('ยอดเงินต้น');
    const rem = f.remaining.trim() ? parseAmount(f.remaining) : parseAmount(f.principal);
    if (!(rem >= 0) || rem > parseAmount(f.principal)) p.push('ยอดหนี้คงเหลือ (ต้องไม่เกินยอดเงินต้น)');
    const nos = rows.map((r) => Number(r.no));
    if (nos.some((n) => !Number.isInteger(n) || n < 1)) p.push('เลขงวดในตาราง');
    if (new Set(nos).size !== nos.length) p.push('เลขงวดซ้ำในตาราง');
    return p;
  }, [f, rows]);

  async function save() {
    if (!user || problems.length || !confirmed) return;
    setSaving(true); setErr(null);
    let debt: Debt | null = null;
    try {
      const principal = parseAmount(f.principal);
      const n = (v: string) => (v.trim() === '' ? null : parseAmount(v));
      debt = await create<Debt>('debts', {
        creditor_name: f.lender.trim().slice(0, 100), debt_type: f.type, principal,
        opening_balance: f.remaining.trim() ? parseAmount(f.remaining) : principal,
        interest_rate: n(f.rate) ?? 0, monthly_payment: n(f.installment) ?? 0,
        due_day: f.dueDay ? Math.min(31, Math.max(1, Number(f.dueDay))) : null,
        term_months: f.term ? Number(f.term) : (rows.length || null),
        start_date: rows.find((r) => r.due)?.due ?? todayKey(), note: 'เพิ่มจากการสแกนเอกสาร',
      });
      if (rows.length) {
        const { error } = await supabase.from('debt_installments').insert(rows.map((r) => ({
          debt_id: debt!.id, no: Number(r.no), due_date: r.due || null,
          principal: n(r.principal), interest: n(r.interest), total: n(r.total), balance_after: n(r.balance),
        })));
        if (error) throw error;
      }
      // เก็บเอกสารต้นฉบับ (รูปที่ย่อแล้ว หรือ PDF เดิม)
      let page = 1;
      for (const file of files) {
        let blob: Blob = file;
        if (file.type.startsWith('image/')) {
          const img = await createImageBitmap(file);
          const k = Math.min(1, 2000 / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
          c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
          blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
        }
        const path = await uploadDebtDoc(user.id, blob, file.name);
        const { error } = await supabase.from('debt_documents').insert({ debt_id: debt.id, path, file_name: file.name.slice(0, 120), mime: blob.type || file.type, page_no: page++ });
        if (error) throw error;
      }
      await reload();
      toast('บันทึกหนี้จากเอกสารแล้ว');
      celebrate({ kind: 'coin', title: 'เพิ่มหนี้จากเอกสารสำเร็จ' });
      nav(`/debts/${debt.id}`, { replace: true });
    } catch (e) {
      setErr((debt ? 'สร้างหนี้แล้ว แต่บันทึกตารางผ่อนหรือเอกสารไม่ครบ: ' : 'บันทึกไม่สำเร็จ: ') + thaiError(e) + (debt ? ' เปิดหน้าหนี้นี้เพื่อตรวจและเพิ่มส่วนที่ขาดได้' : ''));
      if (debt) await reload();
    } finally { setSaving(false); }
  }

  const flag = (k: string) => status[k] === 'missing' ? <span className="text-xs text-red-500">อ่านไม่พบ กรอกเอง</span> : status[k] === 'unclear' ? <span className="text-xs text-amber-500">อ่านไม่ชัด โปรดตรวจ</span> : status[k] === 'ok' ? <span className="text-xs text-neon-green">อ่านได้</span> : null;
  const fld = (k: keyof typeof f, label: string, mode: 'text' | 'decimal' | 'numeric' = 'decimal') => (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2"><span className="text-sm text-neutral-500">{label}</span>{flag(k)}</div>
      <Input value={f[k]} inputMode={mode} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={clsx(status[k] === 'missing' && 'ring-2 ring-red-500/50', status[k] === 'unclear' && 'ring-2 ring-amber-400/60')} />
    </div>
  );

  if (blocked) return (
    <div><PageHeader title="สแกนเอกสารหนี้" back />
      <Card glow="yellow"><p className="font-semibold">ต้องอัปเดตฐานข้อมูลก่อน</p><p className="mt-1 text-sm text-neutral-500">รันไฟล์ migration_002.sql ใน Supabase แล้วปิดเปิดแอปใหม่ จึงจะใช้ตัวสแกนได้</p></Card>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="สแกนเอกสารหนี้" back />
      {step === 'pick' && (
        <>
          <Card glow="cyan">
            <div className="mb-3 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-neon-cyan/15 text-neon-cyan"><ScanLine /></span><div><p className="font-semibold">SMART DEBT SCANNER</p><p className="text-xs text-neutral-500">อ่านในเครื่องของคุณ ไม่ส่งเอกสารไปที่อื่น ฟรี</p></div></div>
            <div className="grid grid-cols-3 gap-2">
              <PickBtn icon={<Camera size={22} />} label="ถ่ายรูป" accept="image/*" capture onPick={addFiles} />
              <PickBtn icon={<ImagePlus size={22} />} label="จากแกลเลอรี" accept="image/*" multiple onPick={addFiles} />
              <PickBtn icon={<FileText size={22} />} label="ไฟล์ PDF" accept="application/pdf,.pdf" multiple onPick={addFiles} />
            </div>
            <p className="mt-3 text-xs text-neutral-500">ถ่ายทีละหน้าได้หลายรูป ถ่ายให้ตรง สว่าง ไม่เอียง จะอ่านได้แม่นขึ้น PDF ที่มีตัวอักษรจริงจะอ่านได้แม่นกว่ารูปถ่ายมาก</p>
          </Card>
          {files.length > 0 && (
            <Card>
              <p className="mb-2 font-semibold">เอกสาร {files.length} ไฟล์</p>
              <ul className="space-y-2">{files.map((x, i) => (
                <li key={i} className="flex items-center gap-2 text-sm"><span className="font-game text-neutral-500">{i + 1}</span><span className="min-w-0 flex-1 truncate">{x.name}</span><button onClick={() => setFiles(files.filter((_, j) => j !== i))} className="grid h-9 w-9 place-items-center rounded-xl bg-black/5 dark:bg-white/5" aria-label="เอาออก"><X size={16} /></button></li>
              ))}</ul>
              <Button block className="mt-4" onClick={read}><ScanLine size={18} />เริ่มอ่านเอกสาร</Button>
            </Card>
          )}
          <ErrorText>{err}</ErrorText>
        </>
      )}

      {step === 'reading' && (
        <Card glow="cyan" className="py-10 text-center">
          <Loader2 className="mx-auto mb-3 animate-spin text-neon-cyan" size={36} />
          <p className="font-semibold">{prog.msg}</p>
          <div className="mx-auto mt-4 h-2 max-w-xs overflow-hidden rounded-full bg-black/10 dark:bg-white/10"><div className="h-full bg-neon-cyan transition-[width]" style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>
          <p className="mt-3 text-xs text-neutral-500">ครั้งแรกต้องโหลดตัวอ่านภาษาไทย อาจใช้เวลา 1–2 นาที</p>
        </Card>
      )}

      {step === 'review' && (
        <>
          <Card glow="yellow">
            <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} className="text-neon-yellow" />ตรวจทุกช่องก่อนบันทึก</p>
            <p className="mt-1 text-sm text-neutral-500">{usedOcr ? 'อ่านจากรูปด้วย OCR ภาษาไทยอาจอ่านผิดได้ โดยเฉพาะตัวเลขและตาราง ' : 'อ่านจากตัวอักษรใน PDF '}ช่องสีแดงคืออ่านไม่พบ ช่องสีเหลืองคืออ่านไม่ชัด แอปไม่เดาค่าแทน</p>
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">ข้อมูลสินเชื่อ</h2>
            <div className="space-y-3">
              {fld('lender', 'บริษัทสินเชื่อ / เจ้าหนี้', 'text')}
              <Field label="ประเภทหนี้"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{DEBT_TYPES.map((t) => <option key={t}>{t}</option>)}</Select></Field>
              <div className="grid grid-cols-2 gap-3">
                {fld('principal', 'ยอดเงินต้น')}
                {fld('remaining', 'ยอดหนี้คงเหลือ')}
                {fld('rate', 'ดอกเบี้ย % ต่อปี')}
                {fld('term', 'จำนวนงวด', 'numeric')}
                {fld('installment', 'ยอดผ่อนต่องวด')}
                {fld('dueDay', 'ครบกำหนดทุกวันที่', 'numeric')}
              </div>
              <p className="text-xs text-neutral-500">ถ้าเว้นยอดหนี้คงเหลือ จะใช้ยอดเงินต้นแทน</p>
            </div>
          </Card>

          <Card glow="cyan">
            <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold">ตารางผ่อนชำระ {rows.length ? `(${rows.length} งวด)` : ''}</h2>
              <Button variant="soft" className="h-9 px-3 text-sm" onClick={() => setRows([...rows, { key: Date.now(), no: String((Number(rows[rows.length - 1]?.no) || 0) + 1), due: '', principal: '', interest: '', total: '', balance: '', flag: null }])}><Plus size={16} />เพิ่มแถว</Button></div>
            {width > 0 && (
              <div className="mb-3 rounded-2xl bg-black/5 p-3 dark:bg-white/[.04]">
                <p className="mb-2 text-xs text-neutral-500">ตัวเลขในแต่ละแถวเรียงจากซ้ายไปขวา เลือกว่าแต่ละตำแหน่งคืออะไร</p>
                <div className="grid grid-cols-2 gap-2">{Array.from({ length: width }, (_, i) => (
                  <label key={i} className="text-xs"><span className="text-neutral-500">ตัวเลขตัวที่ {i + 1} (เช่น {cells.find((c) => c.cells[i] !== undefined)?.cells[i]?.toLocaleString('th-TH')})</span>
                    <Select value={cols[i] ?? 'skip'} onChange={(e) => setCol(i, e.target.value as ColKey)} className="mt-1 h-10 text-sm">{COLS.map((c) => <option key={c.k} value={c.k}>{c.label}</option>)}</Select></label>
                ))}</div>
              </div>
            )}
            {rows.length === 0 ? <p className="py-3 text-center text-sm text-neutral-500">ไม่พบตารางผ่อนในเอกสาร เพิ่มแถวเองได้ หรือข้ามไปก่อนแล้วเพิ่มทีหลังในหน้าหนี้</p> : (
              <div className="-mx-4 overflow-x-auto px-4">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="text-left text-xs text-neutral-500"><th className="w-14 py-1">งวด</th><th>ครบกำหนด</th><th>เงินต้น</th><th>ดอกเบี้ย</th><th>รวม</th><th>คงเหลือ</th><th /></tr></thead>
                  <tbody>{rows.map((r) => {
                    const p = rowProblem({ principal: r.principal ? parseAmount(r.principal) : null, interest: r.interest ? parseAmount(r.interest) : null, total: r.total ? parseAmount(r.total) : null });
                    const warn = r.flag && (r.flag !== 'เงินต้น + ดอกเบี้ย ไม่เท่ากับยอดรวม' || p) ? r.flag : p;
                    const cell = (k: keyof Row, mode = 'decimal', type = 'text') => <input type={type} inputMode={mode as 'decimal'} value={r[k] as string} onChange={(e) => setRow(r.key, k, e.target.value)} className="h-10 w-full min-w-0 rounded-xl border border-black/10 bg-transparent px-2 text-sm dark:border-white/10" />;
                    return (
                      <tr key={r.key} className={clsx('align-top', warn && 'bg-amber-400/10')}>
                        <td className="py-1 pr-1">{cell('no', 'numeric')}</td>
                        <td className="pr-1">{cell('due', 'text', 'date')}</td>
                        <td className="pr-1">{cell('principal')}</td>
                        <td className="pr-1">{cell('interest')}</td>
                        <td className="pr-1">{cell('total')}</td>
                        <td className="pr-1">{cell('balance')}</td>
                        <td><button onClick={() => setRows(rows.filter((x) => x.key !== r.key))} className="grid h-10 w-9 place-items-center text-neutral-400" aria-label="ลบแถว"><Trash2 size={16} /></button></td>
                        {warn && <td className="hidden" />}
                      </tr>
                    );
                  })}</tbody>
                </table>
                {rows.some((r) => r.flag || rowProblem({ principal: r.principal ? parseAmount(r.principal) : null, interest: r.interest ? parseAmount(r.interest) : null, total: r.total ? parseAmount(r.total) : null })) && <p className="mt-2 text-xs text-amber-500">แถวสีเหลืองอ่านไม่ชัดหรือตัวเลขไม่ลงตัว โปรดเทียบกับเอกสาร</p>}
              </div>
            )}
          </Card>

          <details className="neon p-4 text-sm"><summary className="cursor-pointer font-semibold">ข้อความที่อ่านได้ทั้งหมด ({raw.length} บรรทัด)</summary>
            <div className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap text-xs text-neutral-500">{raw.map((l, i) => <div key={i} className={l.conf < 75 ? 'text-amber-500' : ''}>{l.text}</div>)}</div>
          </details>

          <Card glow={confirmed ? 'green' : 'pink'}>
            {problems.length > 0 && <ErrorText>ยังต้องแก้: {problems.join(', ')}</ErrorText>}
            <label className="mt-2 flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-brand-500" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /><span className="text-sm">ฉันตรวจข้อมูลและตารางผ่อนกับเอกสารแล้ว ถูกต้อง</span></label>
            <ErrorText>{err}</ErrorText>
            <div className="mt-3 flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={() => setStep('pick')}>อ่านใหม่</Button>
              <Button className="flex-[2]" loading={saving} disabled={!confirmed || problems.length > 0} onClick={save}><CheckCircle2 size={18} />ยืนยันและบันทึก</Button>
            </div>
          </Card>
        </>
      )}
      <p className="px-1 text-xs text-neutral-500">ยอดในตารางผ่อนบันทึกตามที่คุณยืนยัน แอปไม่คำนวณประมาณแทน หนี้ที่มีอยู่ {data.debts.length} รายการ</p>
    </div>
  );
}

function PickBtn({ icon, label, accept, multiple, capture, onPick }: { icon: React.ReactNode; label: string; accept: string; multiple?: boolean; capture?: boolean; onPick: (f: FileList | null) => void }) {
  return (
    <label className="press neon flex cursor-pointer flex-col items-center gap-1.5 py-4 text-xs font-semibold">
      <span className="text-neon-cyan">{icon}</span>{label}
      <input type="file" className="hidden" accept={accept} multiple={multiple} {...(capture ? { capture: 'environment' as const } : {})} onChange={(e) => { onPick(e.target.files); e.target.value = ''; }} />
    </label>
  );
}
void round2;
