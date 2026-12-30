import { useMemo, useState } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { CURSOR, Button, Card, ChartEmpty, Money, PageHeader, Seg, Stepper } from '../components/ui';
import { inRange, periodRange, shiftAnchor, totals, type PeriodKind } from '../lib/calc';
import { fmtDateTime, money, monthKey, pad, round2, shiftMonth, toDateKey } from '../lib/format';
import { catName } from '../lib/selectors';
import { exportCsv, exportPdf, exportXlsx, type Table } from '../lib/export';

const COLORS = ['var(--income)', 'var(--expense)', 'rgb(var(--b-300))', 'var(--debt)', '#c4a5ff', '#f5d36b', '#5eead4', '#fca5a5', '#a3a3a3'];
const tip = { borderRadius: 14, border: '1px solid rgb(var(--b-400) / .3)', background: 'rgb(var(--tip-bg))', color: 'rgb(var(--tip-fg))', fontSize: 12 };

export function Reports() {
  const { data } = useData();
  const { toast } = useUi();
  const [kind, setKind] = useState<PeriodKind>('month');
  const [anchor, setAnchor] = useState(new Date());
  const [busy, setBusy] = useState<string | null>(null);
  const hide = !!data.profile?.hide_amounts;
  const fmtV = (v: number) => (hide ? '••••' : v.toLocaleString('th-TH'));
  const axis = (v: number) => (hide ? '' : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v));

  const r = useMemo(() => {
    const { start, end, label } = periodRange(kind, anchor);
    const tx = data.transactions.filter((t) => inRange(t.occurred_at, start, end));
    const pays = data.debtPayments.filter((p) => inRange(p.paid_at, start, end));
    const sav = data.savingsTx.filter((t) => inRange(t.occurred_at, start, end));
    const t = totals(tx);
    const debtPaid = round2(pays.reduce((a, p) => a + Number(p.amount), 0));
    const saved = round2(sav.reduce((a, s) => a + (s.type === 'deposit' ? 1 : -1) * Number(s.amount), 0));

    // แบ่งช่วงย่อยสำหรับกราฟ
    const buckets: { key: string; name: string; s: Date; e: Date }[] = [];
    if (kind === 'year') for (let m = 0; m < 12; m++) buckets.push({ key: String(m), name: new Date(start.getFullYear(), m, 1).toLocaleDateString('th-TH', { month: 'short' }), s: new Date(start.getFullYear(), m, 1), e: new Date(start.getFullYear(), m + 1, 1) });
    else if (kind === 'day') for (let h = 0; h < 24; h += 3) buckets.push({ key: String(h), name: `${pad(h)}:00`, s: new Date(start.getTime() + h * 3600000), e: new Date(start.getTime() + (h + 3) * 3600000) });
    else for (let d = new Date(start); d < end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) buckets.push({ key: toDateKey(d), name: kind === 'week' ? d.toLocaleDateString('th-TH', { weekday: 'short' }) : String(d.getDate()), s: d, e: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) });
    const flow = buckets.map((b) => { const x = totals(tx.filter((t) => inRange(t.occurred_at, b.s, b.e))); return { name: b.name, รายรับ: x.income, รายจ่าย: x.expense }; });

    const catMap = new Map<string, number>();
    for (const x of tx.filter((t) => t.type === 'expense')) catMap.set(catName(data, x), round2((catMap.get(catName(data, x)) ?? 0) + Number(x.amount)));
    const cats = [...catMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

    // หนี้คงเหลือรวมและเงินออมสะสม ณ สิ้นแต่ละเดือน (12 เดือนล่าสุดถึงงวดที่เลือก)
    const endM = monthKey(new Date(end.getTime() - 1));
    const months = Array.from({ length: 12 }, (_, i) => shiftMonth(endM, i - 11));
    const trend = months.map((m) => {
      const [y, mo] = m.split('-').map(Number);
      const cut = new Date(y, mo, 1).getTime();
      const debt = data.debts.filter((d) => new Date(d.start_date).getTime() < cut).reduce((a, d) => {
        const paid = data.debtPayments.filter((p) => p.debt_id === d.id && new Date(p.paid_at).getTime() < cut).reduce((s, p) => s + Number(p.amount) - Number(p.interest_amount), 0);
        return a + Math.max(0, Number(d.opening_balance) - paid);
      }, 0);
      const savings = data.savingsTx.filter((s) => new Date(s.occurred_at).getTime() < cut).reduce((a, s) => a + (s.type === 'deposit' ? 1 : -1) * Number(s.amount), 0);
      return { name: new Date(y, mo - 1, 1).toLocaleDateString('th-TH', { month: 'short' }), หนี้คงเหลือ: round2(debt), เงินออม: round2(savings) };
    });
    return { label, tx, pays, sav, t, debtPaid, saved, flow, cats, trend };
  }, [data, kind, anchor]);

  function tables(): Table[] {
    const debtName = (id: string) => data.debts.find((d) => d.id === id)?.creditor_name ?? '';
    const goalName = (id: string) => data.savingsGoals.find((g) => g.id === id)?.name ?? '';
    return [
      { title: 'รายรับรายจ่าย', headers: ['วันที่', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน', 'หมายเหตุ'], rows: r.tx.map((t) => [fmtDateTime(t.occurred_at), t.type === 'income' ? 'รายรับ' : 'รายจ่าย', catName(data, t), Number(t.amount), t.note ?? '']) },
      { title: 'สรุปตามหมวดรายจ่าย', headers: ['หมวดหมู่', 'จำนวนเงิน', 'สัดส่วน %'], rows: r.cats.map((c) => [c.name, c.value, r.t.expense ? round2((c.value / r.t.expense) * 100) : 0]) },
      { title: 'การชำระหนี้', headers: ['วันที่', 'เจ้าหนี้', 'ยอดชำระ', 'ดอกเบี้ย', 'หมายเหตุ'], rows: r.pays.map((p) => [fmtDateTime(p.paid_at), debtName(p.debt_id), Number(p.amount), Number(p.interest_amount), p.note ?? '']) },
      { title: 'เงินออม', headers: ['วันที่', 'เป้าหมาย', 'ประเภท', 'จำนวนเงิน'], rows: r.sav.map((s) => [fmtDateTime(s.occurred_at), goalName(s.goal_id), s.type === 'deposit' ? 'ออม' : 'ถอน', Number(s.amount)]) },
    ];
  }
  const fileBase = `myfinance-${kind}-${toDateKey(periodRange(kind, anchor).start)}`;
  async function run(kindName: string, fn: () => Promise<void>) {
    setBusy(kindName);
    try { await fn(); toast('ส่งออกไฟล์แล้ว'); } catch (e) { toast('ส่งออกไม่สำเร็จ: ' + (e as Error).message, 'err'); } finally { setBusy(null); }
  }

  return (
    <div>
      <PageHeader title="รายงาน" />
      <Seg value={kind} onChange={(v) => { setKind(v); setAnchor(new Date()); }} options={[{ value: 'day', label: 'รายวัน' }, { value: 'week', label: 'รายสัปดาห์' }, { value: 'month', label: 'รายเดือน' }, { value: 'year', label: 'รายปี' }]} />
      <Stepper label={r.label} onPrev={() => setAnchor(shiftAnchor(kind, anchor, -1))} onNext={() => setAnchor(shiftAnchor(kind, anchor, 1))} />

      <div className="mb-3 grid grid-cols-2 gap-3">
        <Card><p className="text-xs text-neutral-500">รายรับ</p><p className="text-xl font-bold text-brand-600 dark:text-brand-300"><Money value={r.t.income} /></p></Card>
        <Card><p className="text-xs text-neutral-500">รายจ่าย</p><p className="text-xl font-bold text-orange-600 dark:text-orange-300"><Money value={r.t.expense} /></p></Card>
        <Card><p className="text-xs text-neutral-500">ชำระหนี้</p><p className="text-xl font-bold text-rose-500 dark:text-rose-300"><Money value={r.debtPaid} /></p></Card>
        <Card><p className="text-xs text-neutral-500">ออมสุทธิ</p><p className="text-xl font-bold text-sky-600 dark:text-sky-300"><Money value={r.saved} sign /></p></Card>
      </div>
      <Card className="mb-3"><p className="text-xs text-neutral-500">คงเหลือหลังหักรายจ่าย ชำระหนี้ และออม</p><p className="text-2xl font-bold"><Money value={round2(r.t.income - r.t.expense - r.debtPaid - r.saved)} sign /></p></Card>

      <Card className="mb-3">
        <h2 className="mb-2 font-semibold">กราฟรายรับและรายจ่าย</h2>
        <div className="h-56">{r.flow.every((f) => !f.รายรับ && !f.รายจ่าย) ? <ChartEmpty /> : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={r.flow} margin={{ left: -12, right: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} tickFormatter={axis} />
            <Tooltip cursor={CURSOR} labelStyle={{ color: 'rgb(var(--muted))' }} formatter={fmtV} contentStyle={tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar isAnimationActive={chartAnim()} dataKey="รายรับ" fill="var(--income)" radius={[4, 4, 0, 0]} /><Bar isAnimationActive={chartAnim()} dataKey="รายจ่าย" fill="var(--expense)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>}</div>
      </Card>

      <Card className="mb-3">
        <h2 className="mb-2 font-semibold">หมวดที่ใช้จ่ายมากที่สุด</h2>
        {r.cats.length === 0 ? <p className="py-6 text-center text-sm text-neutral-500">ไม่มีรายจ่ายในช่วงนี้</p> : (
          <>
            <div className="h-48"><ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie isAnimationActive={chartAnim()} animationDuration={700} data={r.cats} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="90%" paddingAngle={2}>{r.cats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip cursor={CURSOR} labelStyle={{ color: 'rgb(var(--muted))' }} formatter={fmtV} contentStyle={tip} /></PieChart>
            </ResponsiveContainer></div>
            <ul className="mt-2 space-y-2">
              {r.cats.map((c, i) => (
                <li key={c.name} className="flex items-center gap-2 text-sm">
                  <i className="h-3 w-3 flex-none rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="flex-1">{c.name}</span>
                  <span className="text-neutral-500">{Math.round((c.value / r.t.expense) * 100)}%</span>
                  <Money value={c.value} className="w-24 text-right font-semibold" />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card className="mb-3">
        <h2 className="mb-2 font-semibold">กราฟหนี้สินและเงินออม (12 เดือน)</h2>
        <div className="h-56">{r.trend.every((t) => !t.หนี้คงเหลือ && !t.เงินออม) ? <ChartEmpty text="ยังไม่มีข้อมูลหนี้สินหรือเงินออม" /> : <ResponsiveContainer width="100%" height="100%">
          <LineChart data={r.trend} margin={{ left: -10, right: 6 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'currentColor' }} axisLine={false} tickLine={false} tickFormatter={axis} />
            <Tooltip cursor={CURSOR} labelStyle={{ color: 'rgb(var(--muted))' }} formatter={fmtV} contentStyle={tip} /><Legend wrapperStyle={{ fontSize: 12 }} />
            <Line isAnimationActive={chartAnim()} type="monotone" dataKey="หนี้คงเหลือ" stroke="var(--debt)" strokeWidth={2} dot={false} />
            <Line isAnimationActive={chartAnim()} type="monotone" dataKey="เงินออม" stroke="rgb(var(--b-400))" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>}</div>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">ส่งออกรายงานช่วงนี้</h2>
        <div className="grid grid-cols-3 gap-2">
          <Button variant="soft" loading={busy === 'pdf'} onClick={() => run('pdf', () => exportPdf(`รายงาน${r.label}`, [['รายรับ', money(r.t.income)], ['รายจ่าย', money(r.t.expense)], ['ชำระหนี้', money(r.debtPaid)], ['ออมสุทธิ', money(r.saved)]], tables(), fileBase + '.pdf'))}><FileText size={18} />PDF</Button>
          <Button variant="soft" loading={busy === 'xlsx'} onClick={() => run('xlsx', () => exportXlsx(tables(), fileBase + '.xlsx'))}><FileSpreadsheet size={18} />Excel</Button>
          <Button variant="soft" loading={busy === 'csv'} onClick={() => run('csv', () => exportCsv(tables()[0], fileBase + '.csv'))}><FileDown size={18} />CSV</Button>
        </div>
        <p className="mt-2 text-xs text-neutral-500">CSV มีเฉพาะรายการรายรับรายจ่าย ส่วน PDF และ Excel มีครบทุกหมวด</p>
      </Card>
    </div>
  );
}
