import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, FileUp, TriangleAlert } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, ErrorText, Field, Money, PageHeader, Select } from '../components/ui';
import { FIELDS, TEMPLATE_HEADERS, findHeaderRow, guessMapping, parseRows, readSheet, type Mapping } from '../lib/debtImport';
import { exportXlsx } from '../lib/export';
import { thaiError } from '../lib/supabase';

export function DebtImport() {
  const { data, create } = useData();
  const { toast } = useUi();
  const nav = useNavigate();
  const [fileName, setFileName] = useState('');
  const [book, setBook] = useState<Awaited<ReturnType<typeof readSheet>> | null>(null);
  const [sheet, setSheet] = useState('');
  const [rows, setRows] = useState<unknown[][]>([]);
  const [headerRow, setHeaderRow] = useState(0);
  const [map, setMap] = useState<Mapping>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  function loadSheet(b: NonNullable<typeof book>, name: string) {
    const r = b.rowsOf(name);
    const h = findHeaderRow(r);
    setSheet(name); setRows(r); setHeaderRow(h);
    setMap(guessMapping((r[h] ?? []).map((c) => String(c ?? ''))));
  }

  async function pick(file: File) {
    setErr(null); setBook(null); setRows([]);
    try {
      const b = await readSheet(file);
      setFileName(file.name); setBook(b);
      loadSheet(b, b.sheets[0]);
    } catch (e) { setErr(e instanceof Error ? e.message : 'อ่านไฟล์ไม่ได้'); }
  }

  const headers = (rows[headerRow] ?? []).map((c, i) => String(c ?? '').trim() || `คอลัมน์ ${i + 1}`);
  const parsed = useMemo(() => (rows.length ? parseRows(rows, headerRow, map, data.debts) : []), [rows, headerRow, map, data.debts]);
  const ready = parsed.filter((p) => p.data && !p.duplicate);
  const bad = parsed.filter((p) => !p.data);
  const dups = parsed.filter((p) => p.duplicate);
  const missing = FIELDS.filter((f) => f.required && map[f.key] === undefined && !(f.key === 'principal' && map.opening !== undefined));

  async function save() {
    setBusy(true); setProgress(0);
    let ok = 0;
    try {
      for (const p of ready) { await create('debts', p.data!); ok++; setProgress(ok); }
      toast(`นำเข้าหนี้แล้ว ${ok} รายการ`);
      nav('/debts', { replace: true });
    } catch (e) {
      setErr(`บันทึกได้ ${ok} รายการ แล้วหยุดเพราะ: ${thaiError(e)} ลองนำเข้าไฟล์เดิมอีกครั้งได้ รายการที่บันทึกแล้วจะถูกข้าม`);
    } finally { setBusy(false); }
  }

  async function template() {
    try {
      await exportXlsx([{ title: 'หนี้สิน', headers: TEMPLATE_HEADERS, rows: [] }], 'myfinance-debt-template.xlsx');
      toast('สร้างไฟล์ตัวอย่างแล้ว');
    } catch (e) { toast(thaiError(e), 'err'); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="นำเข้าหนี้จากไฟล์" back />
      <Card>
        <p className="mb-3 text-sm text-neutral-500">รองรับไฟล์ Excel (.xlsx, .xls) และ CSV แถวแรกเป็นหัวตาราง หนึ่งแถวต่อหนี้หนึ่งก้อน ต้องมีอย่างน้อยชื่อเจ้าหนี้กับยอดหนี้</p>
        <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-brand-600 font-semibold text-white">
          <FileUp size={20} /> {fileName ? 'เลือกไฟล์ใหม่' : 'เลือกไฟล์'}
          <input type="file" className="hidden" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} />
        </label>
        {fileName && <p className="mt-2 truncate text-center text-sm text-neutral-500">{fileName}</p>}
        <Button variant="ghost" block className="mt-3" onClick={template}><Download size={18} />ดาวน์โหลดไฟล์ตัวอย่าง</Button>
        <p className="mt-2 text-xs text-neutral-500">ยังอ่านรูปถ่ายหรือ PDF ใบแจ้งหนี้ไม่ได้ ให้ใช้ไฟล์ตาราง</p>
      </Card>
      <ErrorText>{err}</ErrorText>

      {book && rows.length > 0 && (
        <>
          <Card>
            <h2 className="mb-3 font-semibold">จับคู่คอลัมน์</h2>
            <div className="space-y-3">
              {book.sheets.length > 1 && (
                <Field label="แผ่นงาน"><Select value={sheet} onChange={(e) => loadSheet(book, e.target.value)}>{book.sheets.map((s) => <option key={s}>{s}</option>)}</Select></Field>
              )}
              <Field label="แถวหัวตาราง">
                <Select value={headerRow} onChange={(e) => { const h = Number(e.target.value); setHeaderRow(h); setMap(guessMapping((rows[h] ?? []).map((c) => String(c ?? '')))); }}>
                  {rows.slice(0, 10).map((r, i) => <option key={i} value={i}>แถว {i + 1}: {(r ?? []).filter(Boolean).slice(0, 3).join(', ').slice(0, 40)}</option>)}
                </Select>
              </Field>
              {FIELDS.map((f) => (
                <Field key={f.key} label={f.label + (f.required ? ' *' : '')}>
                  <Select value={map[f.key] ?? ''} onChange={(e) => setMap({ ...map, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) } as Mapping)}>
                    <option value="">ไม่มีในไฟล์</option>
                    {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                  </Select>
                </Field>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="mb-2 font-semibold">ตรวจก่อนบันทึก</h2>
            {missing.length > 0 ? <ErrorText>ยังไม่ได้เลือกคอลัมน์: {missing.map((f) => f.label).join(', ')}</ErrorText> : (
              <>
                <div className="mb-3 grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-2xl bg-brand-50 p-2 dark:bg-brand-900/50"><b className="block text-lg">{ready.length}</b>พร้อมนำเข้า</div>
                  <div className="rounded-2xl bg-black/5 p-2 dark:bg-white/5"><b className="block text-lg">{dups.length}</b>ซ้ำ ข้าม</div>
                  <div className="rounded-2xl bg-red-50 p-2 dark:bg-red-500/10"><b className="block text-lg">{bad.length}</b>มีปัญหา</div>
                </div>
                <ul className="divide-y divide-black/5 dark:divide-white/5">
                  {parsed.map((p) => (
                    <li key={p.row} className="flex gap-3 py-2.5 text-sm">
                      <span className="mt-0.5 flex-none">{p.data && !p.duplicate ? <CheckCircle2 size={18} className="text-brand-500" /> : <TriangleAlert size={18} className={p.duplicate ? 'text-neutral-400' : 'text-red-500'} />}</span>
                      <span className="min-w-0 flex-1">
                        {p.data ? (
                          <>
                            <span className="block font-medium">{p.data.creditor_name} <span className="text-xs text-neutral-500">· {p.data.debt_type}</span></span>
                            <span className="block text-xs text-neutral-500">
                              ยอดเริ่มต้น <Money value={p.data.principal} /> · คงเหลือ <Money value={p.data.opening_balance} />
                              {p.data.monthly_payment ? <> · ผ่อน <Money value={p.data.monthly_payment} /></> : null}
                              {p.data.interest_rate ? ` · ดอกเบี้ย ${p.data.interest_rate}%` : ''}
                              {p.data.due_day ? ` · ทุกวันที่ ${p.data.due_day}` : ''}
                            </span>
                            {p.duplicate && <span className="block text-xs text-neutral-500">มีหนี้ชื่อนี้ยอดนี้อยู่แล้ว จะข้าม</span>}
                          </>
                        ) : <span className="block text-red-500">แถว {p.row}: {p.errors.join(', ')}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {parsed.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">ไม่พบแถวข้อมูลใต้หัวตาราง</p>}
              </>
            )}
          </Card>
          <Button block loading={busy} disabled={!!missing.length || ready.length === 0} onClick={save}>
            {busy ? `กำลังบันทึก ${progress}/${ready.length}` : `บันทึกหนี้ ${ready.length} รายการ`}
          </Button>
        </>
      )}
    </div>
  );
}

