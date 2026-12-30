import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useUi } from '../context/UiContext';
import { exportPdf, exportXlsx, type Table } from '../lib/export';
import { useSearchParams } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, Money, PageHeader, Progress, Stepper } from '../components/ui';
import { Mascot, type Mood } from '../components/Mascot';
import { CatIcon } from '../components/CatIcon';
import { totals, txMonthKey } from '../lib/calc';
import { catName } from '../lib/selectors';
import { fmtDate, money, monthKey, shiftMonth } from '../lib/format';
import type { AppData } from '../lib/types';

function monthStats(d: AppData, m: string) {
  const tx = d.transactions.filter((t) => txMonthKey(t.occurred_at) === m);
  const t = totals(tx);
  const cats = new Map<string, number>();
  for (const x of tx.filter((x) => x.type === 'expense')) cats.set(catName(d, x), (cats.get(catName(d, x)) ?? 0) + Number(x.amount));
  const saved = d.savingsTx.filter((x) => txMonthKey(x.occurred_at) === m).reduce((a, x) => a + (x.type === 'deposit' ? 1 : -1) * Number(x.amount), 0);
  const debtPaid = d.debtPayments.filter((x) => txMonthKey(x.paid_at) === m).reduce((a, x) => a + Number(x.amount), 0);
  const days = new Set(tx.map((x) => new Date(x.occurred_at).getDate())).size;
  const biggest = tx.filter((x) => x.type === 'expense').sort((a, b) => Number(b.amount) - Number(a.amount))[0] ?? null;
  // คงเหลือ = รายรับ − รายจ่าย − จ่ายหนี้ − โอนเข้าเงินออม (สูตรเดียวกับหน้ารายงานและยอดเงินคงเหลือ)
  const left = Math.round((t.income - t.expense - debtPaid - saved) * 100) / 100;
  return { tx, ...t, cats, saved, debtPaid, days, biggest, left };
}

/** สรุปเดือน: เทียบกับเดือนก่อน พร้อมคำพูดของน้องกล้า (คำนวณจากข้อมูลจริง ไม่บันทึกอะไร) */
export function MonthSummary() {
  const { data } = useData();
  const { toast } = useUi();
  const [busy, setBusy] = useState<string | null>(null);
  const [q] = useSearchParams();
  const [m, setM] = useState(q.get('m') ?? shiftMonth(monthKey(new Date()), new Date().getDate() <= 7 ? -1 : 0));
  const cur = useMemo(() => monthStats(data, m), [data, m]);
  const prev = useMemo(() => monthStats(data, shiftMonth(m, -1)), [data, m]);
  const label = new Date(m + '-01T00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  const top = [...cur.cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const diffExp = cur.expense - prev.expense;
  const [mood, say]: [Mood, string] = !cur.tx.length ? ['sleepy', 'เดือนนี้ยังไม่มีรายการเลย']
    : cur.left < 0 ? ['worried', `เดือนนี้เงินออกมากกว่าเงินเข้า ${money(-cur.left)} บาท ลองดูหมวดที่ใช้เยอะด้านล่างนะ`]
    : prev.expense > 0 && diffExp < 0 ? ['cheer', `ใช้จ่ายน้อยกว่าเดือนก่อน ${money(-diffExp)} บาท เก่งมาก!`]
    : cur.left > 0 ? ['happy', `เดือนนี้เหลือเงิน ${money(cur.left)} บาท`]
    : ['calm', 'เงินเข้ากับเงินออกเท่ากันพอดี'];

  async function report(kind: 'pdf' | 'xlsx') {
    setBusy(kind);
    try {
      const cats: Table = { title: 'รายจ่ายตามหมวด', headers: ['หมวด', 'เดือนนี้', 'เดือนก่อน'], rows: [...cur.cats.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, prev.cats.get(k) ?? 0]) };
      const list: Table = { title: 'รายการทั้งหมด', headers: ['วันที่', 'ประเภท', 'หมวด', 'หมายเหตุ', 'จำนวนเงิน'], rows: [...cur.tx].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)).map((t) => [fmtDate(t.occurred_at), t.type === 'income' ? 'รายรับ' : 'รายจ่าย', catName(data, t), t.note ?? '', Number(t.amount)]) };
      const sumRows: [string, string][] = [['รายรับ', money(cur.income)], ['รายจ่าย', money(cur.expense)], ['จ่ายหนี้', money(cur.debtPaid)], ['ออมเพิ่ม', money(cur.saved)], ['คงเหลือ', money(cur.left)]];
      if (kind === 'pdf') await exportPdf(`สรุปการเงิน ${label}`, sumRows, [cats, list], `myfinance-${m}.pdf`);
      else await exportXlsx([{ title: 'สรุป', headers: ['รายการ', 'จำนวนเงิน'], rows: sumRows }, cats, list], `myfinance-${m}.xlsx`);
    } catch { toast('ส่งออกไม่สำเร็จ', 'err'); } finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="สรุปประจำเดือน" back />
      <Stepper label={label} onPrev={() => setM(shiftMonth(m, -1))} onNext={() => setM(shiftMonth(m, 1))} />
      <Card>
        <div className="flex items-center gap-3">
          <Mascot mood={mood} size={84} className="flex-none" />
          <p className="flex-1 rounded-2xl rounded-tl-md bg-cream-100 px-3 py-2 text-sm dark:bg-ink-700">{say}</p>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="รายรับ" value={cur.income} prev={prev.income} good="up" />
        <Stat label="รายจ่าย" value={cur.expense} prev={prev.expense} good="down" />
        <Stat label="ออมเพิ่ม" value={cur.saved} prev={prev.saved} good="up" />
        <Stat label="จ่ายหนี้" value={cur.debtPaid} prev={prev.debtPaid} good="up" />
      </div>
      <Card>
        <div className="flex justify-between"><span className="text-neutral-500">คงเหลือเดือนนี้</span><Money value={cur.left} sign className={`font-game text-xl font-black ${cur.left < 0 ? 'text-rose-600' : 'text-brand-600'}`} /></div>
        <p className="mt-1 text-xs text-neutral-500">รายรับ − รายจ่าย − จ่ายหนี้ − ออมเพิ่ม (การจ่ายหนี้ไม่ได้นับเป็นรายจ่าย จึงไม่ซ้ำ) · จดรายการ {cur.days} วัน</p>
      </Card>
      {top.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">ใช้เงินไปกับอะไร</h2>
          <ul className="space-y-3">
            {top.map(([name, v]) => {
              const p = prev.cats.get(name) ?? 0;
              return (
                <li key={name} className="flex items-center gap-3">
                  <CatIcon name={name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm"><span className="truncate font-medium">{name}</span><Money value={v} className="font-semibold" /></div>
                    <Progress value={(v / cur.expense) * 100} />
                    <p className="mt-0.5 text-xs text-neutral-500">{Math.round((v / cur.expense) * 100)}% ของรายจ่าย{p ? ` · เดือนก่อน ${money(p)}` : ' · เดือนก่อนไม่มี'}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="soft" disabled={!cur.tx.length} loading={busy === 'pdf'} onClick={() => report('pdf')}><FileText size={18} />รายงาน PDF</Button>
        <Button variant="soft" disabled={!cur.tx.length} loading={busy === 'xlsx'} onClick={() => report('xlsx')}><FileSpreadsheet size={18} />Excel</Button>
      </div>
      {cur.biggest && <Card><p className="text-sm text-neutral-500">รายจ่ายก้อนใหญ่สุด</p><p className="font-semibold">{catName(data, cur.biggest)}{cur.biggest.note ? ` · ${cur.biggest.note}` : ''}</p><p className="text-sm text-neutral-500"><Money value={cur.biggest.amount} /> บาท · {fmtDate(cur.biggest.occurred_at, { day: 'numeric', month: 'short' })}</p></Card>}
    </div>
  );
}

function Stat({ label, value, prev, good }: { label: string; value: number; prev: number; good: 'up' | 'down' }) {
  const d = value - prev;
  const better = good === 'up' ? d > 0 : d < 0;
  return (
    <Card className="!p-3">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="font-game text-lg font-black"><Money value={value} /></p>
      {prev || value ? <p className={`flex items-center gap-1 text-xs ${d === 0 ? 'text-neutral-400' : better ? 'text-brand-600' : 'text-rose-600'}`}>{d > 0 ? <TrendingUp size={13} /> : d < 0 ? <TrendingDown size={13} /> : null}{d === 0 ? 'เท่าเดือนก่อน' : `${d > 0 ? '+' : '−'}${money(Math.abs(d))} จากเดือนก่อน`}</p> : <p className="text-xs text-neutral-400">-</p>}
    </Card>
  );
}
