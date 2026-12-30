import { useMemo, useRef, useState, type DragEvent } from 'react';
import { CheckCircle2, FileUp, TriangleAlert } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, ConfirmButton, Money, PageHeader, Select } from '../components/ui';
import { defaultWalletId, walletField } from '../components/WalletPicker';
import { buildRows, guessColumns, parseCsv, type Col, type ImportRow } from '../lib/csvImport';
import { clsx } from '../lib/format';

const COLS: { k: Col; label: string; need?: boolean }[] = [{ k: 'date', label: 'วันที่', need: true }, { k: 'amount', label: 'จำนวนเงิน', need: true }, { k: 'type', label: 'ประเภท' }, { k: 'cat', label: 'หมวดหมู่' }, { k: 'note', label: 'หมายเหตุ' }];

/** นำเข้ารายการจากไฟล์ CSV: ตรวจทุกแถวก่อนบันทึก รายการที่ซ้ำกับของเดิมไม่ถูกเลือกไว้ และต้องกดยืนยันก่อนบันทึก */
export function ImportCsv() {
  const { data, walletReady, offline, create } = useData();
  const { toast } = useUi();
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [table, setTable] = useState<string[][]>([]);
  const [cols, setCols] = useState<Partial<Record<Col, number>>>({});
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [on, setOn] = useState<Set<string>>(new Set());
  const [fallback, setFallback] = useState<{ income: string; expense: string }>({ income: '', expense: '' });
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [hover, setHover] = useState(false);

  const rebuild = (t: string[][], c: Partial<Record<Col, number>>) => {
    const r = buildRows(t, c, data);
    setRows(r); setOn(new Set(r.filter((x) => x.ok && !x.dup).map((x) => x.key)));
    const other = (l: { id: string; name: string }[]) => (l.find((x) => /อื่น/.test(x.name)) ?? l[0])?.id ?? '';
    setFallback({ income: other(data.incomeCategories), expense: other(data.expenseCategories) });
  };
  async function load(f: File | undefined) {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast('ไฟล์ใหญ่เกิน 5 MB', 'warn');
    const t = parseCsv(await f.text());
    if (t.length < 2) return toast('ไม่พบข้อมูลในไฟล์ ต้องมีหัวตารางและอย่างน้อย 1 แถว', 'warn');
    const c = guessColumns(t[0]);
    setName(f.name); setTable(t); setCols(c); rebuild(t, c);
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setHover(false); void load(e.dataTransfer.files?.[0]); };
  const setCol = (k: Col, v: string) => { const c = { ...cols, [k]: v === '' ? undefined : Number(v) }; setCols(c); rebuild(table, c); };
  const edit = (key: string, patch: Partial<ImportRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, ...(patch.type ? { catId: null } : {}) } : r)));
  const chosen = rows.filter((r) => on.has(r.key) && r.ok);
  const stats = useMemo(() => ({ ok: rows.filter((r) => r.ok && !r.dup).length, dup: rows.filter((r) => r.dup).length, bad: rows.filter((r) => !r.ok).length }), [rows]);
  const needCols = COLS.filter((c) => c.need && cols[c.k] === undefined);

  async function save() {
    const wallet = defaultWalletId(data);
    setProgress({ done: 0, total: chosen.length });
    let done = 0, fail = 0;
    for (const r of chosen) {
      const cat = r.catId || (r.type === 'income' ? fallback.income : fallback.expense) || null;
      try {
        await create('transactions', {
          type: r.type, amount: Math.round(r.amount * 100) / 100, occurred_at: r.occurred_at, note: r.note || null, receipt_path: null,
          income_category_id: r.type === 'income' ? cat : null, expense_category_id: r.type === 'expense' ? cat : null,
          ...walletField(walletReady, wallet), client_ref: r.ref,
        });
        done++;
      } catch { fail++; }
      setProgress({ done: done + fail, total: chosen.length });
    }
    setProgress(null);
    toast(fail ? `บันทึกได้ ${done} รายการ ไม่สำเร็จ ${fail} รายการ` : `นำเข้า ${done} รายการแล้ว`, fail ? 'warn' : 'ok');
    const left = new Set(chosen.map((r) => r.key));
    setRows((rs) => rs.map((r) => (left.has(r.key) ? { ...r, dup: true } : r)));
    setOn(new Set());
  }

  return (
    <div className="space-y-4">
      <PageHeader title="นำเข้า CSV" back />
      <div onDragOver={(e) => { e.preventDefault(); setHover(true); }} onDragLeave={() => setHover(false)} onDrop={drop}
        className={clsx('neon flex flex-col items-center gap-3 border-2 border-dashed p-8 text-center transition-colors', hover ? 'border-brand-400 bg-brand-500/10' : 'border-black/10 dark:border-white/15')}>
        <FileUp size={36} className="text-brand-500" />
        <p className="font-semibold">{name || 'ลากไฟล์ CSV มาวางที่นี่'}</p>
        <p className="text-sm text-neutral-500">ต้องมีคอลัมน์วันที่และจำนวนเงิน ใช้ไฟล์ CSV ที่ส่งออกจากหน้ารายงานของแอปนี้ได้เลย</p>
        <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} />
        <Button variant="soft" onClick={() => file.current?.click()}><FileUp size={16} />เลือกไฟล์</Button>
      </div>

      {table.length > 0 && (<>
        <Card>
          <h2 className="mb-2 font-semibold">จับคู่คอลัมน์</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {COLS.map((c) => (
              <label key={c.k} className="text-xs text-neutral-500">{c.label}{c.need && ' *'}
                <Select value={cols[c.k] ?? ''} onChange={(e) => setCol(c.k, e.target.value)} className="mt-1 !h-10 text-sm">
                  <option value="">{c.need ? 'เลือกคอลัมน์' : 'ไม่ใช้'}</option>{table[0].map((h, i) => <option key={i} value={i}>{h || `คอลัมน์ ${i + 1}`}</option>)}
                </Select>
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-neutral-500">หมวดสำรองของรายจ่ายที่ไม่ตรงชื่อ
              <Select value={fallback.expense} onChange={(e) => setFallback({ ...fallback, expense: e.target.value })} className="mt-1 !h-10 text-sm">{data.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
            <label className="text-xs text-neutral-500">หมวดสำรองของรายรับที่ไม่ตรงชื่อ
              <Select value={fallback.income} onChange={(e) => setFallback({ ...fallback, income: e.target.value })} className="mt-1 !h-10 text-sm">{data.incomeCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
          </div>
        </Card>

        {needCols.length > 0 ? <p className="rounded-2xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">เลือกคอลัมน์ {needCols.map((c) => c.label).join(' และ ')} ก่อน</p> : (<>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-700 dark:text-emerald-300">ใหม่ {stats.ok}</span>
            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-amber-700 dark:text-amber-300">ซ้ำกับของเดิม {stats.dup}</span>
            <span className="rounded-full bg-rose-500/10 px-3 py-1 text-rose-700 dark:text-rose-300">อ่านไม่ได้ {stats.bad}</span>
            <span className="flex-1" />
            {offline !== null ? <span className="text-amber-600">ออฟไลน์อยู่ บันทึกไม่ได้</span>
              : progress ? <span className="font-semibold">กำลังบันทึก {progress.done}/{progress.total}</span>
              : <ConfirmButton tone="primary" onConfirm={save} className={clsx('inline-flex h-10 items-center gap-1.5 rounded-xl px-4 font-semibold', chosen.length ? 'btn-primary' : 'pointer-events-none bg-black/5 text-neutral-400 dark:bg-white/10')}><CheckCircle2 size={16} />บันทึก {chosen.length} รายการ</ConfirmButton>}
          </div>
          <Card className="overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead className="bg-black/[.03] text-left text-xs text-neutral-500 dark:bg-white/[.04]"><tr><th className="px-3 py-2"></th><th className="px-3 py-2">แถว</th><th className="px-3 py-2">วันที่</th><th className="px-3 py-2">ประเภท</th><th className="px-3 py-2">หมวด</th><th className="px-3 py-2 text-right">จำนวน</th><th className="px-3 py-2">หมายเหตุ</th><th className="px-3 py-2">สถานะ</th></tr></thead>
              <tbody>
                {rows.slice(0, 500).map((r) => {
                  const list = r.type === 'income' ? data.incomeCategories : data.expenseCategories;
                  return (
                    <tr key={r.key} className={clsx('border-t border-black/5 dark:border-white/[.06]', !r.ok && 'opacity-60')}>
                      <td className="px-3 py-1.5"><input type="checkbox" disabled={!r.ok} checked={on.has(r.key)} onChange={() => setOn((s) => { const n = new Set(s); if (n.has(r.key)) n.delete(r.key); else n.add(r.key); return n; })} className="h-4 w-4 accent-[rgb(var(--b-500))]" aria-label={`เลือกแถว ${r.line}`} /></td>
                      <td className="px-3 py-1.5 text-neutral-400">{r.line}</td>
                      <td className="whitespace-nowrap px-3 py-1.5">{r.occurred_at ? new Date(r.occurred_at).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                      <td className="px-3 py-1.5"><select value={r.type} disabled={!r.ok} onChange={(e) => edit(r.key, { type: e.target.value as ImportRow['type'] })} className="rounded-lg bg-transparent text-sm"><option value="expense">รายจ่าย</option><option value="income">รายรับ</option></select></td>
                      <td className="px-3 py-1.5"><select value={r.catId ?? ''} disabled={!r.ok} onChange={(e) => edit(r.key, { catId: e.target.value || null })} className="max-w-[10rem] rounded-lg bg-transparent text-sm"><option value="">{r.catText ? `${r.catText} → หมวดสำรอง` : 'หมวดสำรอง'}</option>{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td>
                      <td className={clsx('num whitespace-nowrap px-3 py-1.5 text-right font-semibold', r.type === 'income' ? 'text-emerald-600 dark:text-emerald-300' : 'text-orange-600 dark:text-orange-300')}>{r.ok ? <Money value={r.amount} /> : '-'}</td>
                      <td className="max-w-[14rem] truncate px-3 py-1.5 text-neutral-500">{r.note || '-'}</td>
                      <td className="whitespace-nowrap px-3 py-1.5 text-xs">{!r.ok ? <span className="text-rose-600">{r.problem}</span> : r.dup ? <span className="inline-flex items-center gap-1 text-amber-600"><TriangleAlert size={13} />ซ้ำ</span> : <span className="text-emerald-600">ใหม่</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length > 500 && <p className="p-3 text-center text-xs text-neutral-500">แสดง 500 แถวแรก จากทั้งหมด {rows.length} แถว ทุกแถวที่เลือกจะถูกบันทึก</p>}
          </Card>
          <p className="px-1 text-xs text-neutral-500">รายการที่วันที่ ประเภท จำนวนเงิน และหมายเหตุตรงกับของเดิม ถือว่าซ้ำ และไม่ถูกเลือกไว้ ติ๊กเองได้ถ้าเป็นคนละรายการจริง รายการที่นำเข้าใช้บัญชีหลัก และไม่มีรูปใบเสร็จ</p>
        </>)}
      </>)}
    </div>
  );
}
