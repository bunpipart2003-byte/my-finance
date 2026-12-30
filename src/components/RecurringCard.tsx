import { useEffect, useState } from 'react';
import { Check, Repeat, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card, Money } from './ui';
import { CatIcon } from './CatIcon';
import { dueBills, type DueBill } from '../lib/recurring';
import { sget, sset } from '../lib/security';
import { fmtDate } from '../lib/format';
import { tap } from '../lib/haptics';

const SKIP_KEY = 'skipped_bills';

/** การ์ดรายการประจำที่ถึงกำหนด: บันทึกเป็นรายจ่ายเมื่อผู้ใช้กดยืนยันเท่านั้น */
export function RecurringCard() {
  const { data, create } = useData();
  const { toast } = useUi();
  const [list, setList] = useState<DueBill[]>([]);
  const [skipped, setSkipped] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { void sget(SKIP_KEY).then((v) => { try { setSkipped(new Set(JSON.parse(v || '[]'))); } catch { setSkipped(new Set()); } }); }, []);
  useEffect(() => { if (skipped) void dueBills(data, skipped).then(setList); }, [data, skipped]);
  if (!list.length) return null;

  async function record(items: DueBill[]) {
    setBusy(items.length > 1 ? 'all' : items[0].ref);
    let ok = 0;
    for (const { bill, date, ref } of items) {
      try {
        await create('transactions', {
          type: 'expense', amount: Number(bill.amount), occurred_at: new Date(`${date}T09:00:00`).toISOString(),
          note: bill.name, expense_category_id: bill.expense_category_id, income_category_id: null, receipt_path: null, client_ref: ref,
        });
        ok++;
      } catch { /* บันทึกไปแล้ว (client_ref ซ้ำ) หรือผิดพลาด */ }
    }
    setBusy(null);
    if (ok) { tap(); toast(`บันทึกรายการประจำ ${ok} รายการแล้ว`); } else toast('รายการนี้บันทึกไปแล้ว หรือบันทึกไม่สำเร็จ', 'err');
  }
  async function skip(ref: string) {
    const next = new Set(skipped); next.add(ref);
    setSkipped(next);
    await sset(SKIP_KEY, JSON.stringify([...next].slice(-200)));
  }

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Repeat size={18} className="text-sky-500" />รายการประจำถึงกำหนด</h2>
        {list.length > 1 && <Button variant="soft" className="h-9 px-3 text-sm" loading={busy === 'all'} onClick={() => record(list)}>บันทึกทั้งหมด</Button>}
      </div>
      <p className="mb-2 text-xs text-neutral-500">ยังไม่ได้บันทึกเดือนนี้ กดบันทึกเมื่อจ่ายแล้ว หรือข้ามถ้าเดือนนี้ไม่ได้จ่าย</p>
      <ul className="space-y-2">
        {list.map((x) => (
          <li key={x.ref} className="flex items-center gap-3">
            <CatIcon name={data.expenseCategories.find((c) => c.id === x.bill.expense_category_id)?.name ?? x.bill.name} size={40} />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.bill.name}</span><span className="text-xs text-neutral-500">ครบกำหนด {fmtDate(x.date, { day: 'numeric', month: 'short' })} · <Money value={x.bill.amount} /> บาท</span></span>
            <button onClick={() => skip(x.ref)} className="grid h-10 w-10 place-items-center rounded-xl bg-black/5 text-neutral-500 dark:bg-white/5" aria-label={`ข้าม ${x.bill.name} เดือนนี้`}><X size={18} /></button>
            <button onClick={() => record([x])} disabled={!!busy} className="chunky grid h-10 w-10 place-items-center rounded-xl bg-brand-500 text-white disabled:opacity-50" aria-label={`บันทึก ${x.bill.name}`}><Check size={18} /></button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
