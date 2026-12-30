import { useEffect, useMemo, useState } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Coffee, History, Store, TrendingUp } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { Card, Empty, Money, PageHeader, Skeleton } from '../components/ui';
import { catName } from '../lib/selectors';
import { totals, txMonthKey } from '../lib/calc';
import { daysInMonth, fmtDate, money, monthKey, round2, shiftMonth, toDateKey } from '../lib/format';
import { supabase } from '../lib/supabase';

const WD = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const tip = { borderRadius: 14, border: '1px solid rgb(var(--b-400) / .3)', background: 'rgb(var(--tip-bg))', color: 'rgb(var(--tip-fg))', fontSize: 12 };

/** วิเคราะห์พฤติกรรมการใช้เงินจากข้อมูลจริง */
export function InsightsPage() {
  const { data } = useData();
  const hide = !!data.profile?.hide_amounts;
  const r = useMemo(() => {
    const now = new Date(), cur = monthKey(now), prev = shiftMonth(cur, -1), day = now.getDate();
    const exp = data.transactions.filter((t) => t.type === 'expense');
    const curTx = exp.filter((t) => txMonthKey(t.occurred_at) === cur), prevTx = exp.filter((t) => txMonthKey(t.occurred_at) === prev);
    const curSum = curTx.reduce((a, t) => a + Number(t.amount), 0), prevSum = prevTx.reduce((a, t) => a + Number(t.amount), 0);
    const perDayCur = round2(curSum / day), perDayPrev = round2(prevSum / daysInMonth(prev));
    const since = new Date(now); since.setDate(since.getDate() - 90);
    const last90 = exp.filter((t) => new Date(t.occurred_at) >= since);
    const wd = Array.from({ length: 7 }, (_, i) => ({ name: WD[i], v: 0, n: 0 }));
    // เฉลี่ยต่อวันของแต่ละวันในสัปดาห์ (หารด้วยจำนวนวันนั้นที่ผ่านมา ไม่ใช่จำนวนรายการ)
    for (let i = 0; i < 90; i++) { const d = new Date(since); d.setDate(d.getDate() + i + 1); wd[d.getDay()].n++; }
    for (const t of last90) wd[new Date(t.occurred_at).getDay()].v += Number(t.amount);
    const wdAvg = wd.map((w) => ({ name: w.name, v: w.n ? round2(w.v / w.n) : 0 }));
    const topWd = [...wdAvg].sort((a, b) => b.v - a.v)[0];
    const byCat = (tx: typeof exp) => { const m = new Map<string, number>(); for (const t of tx) m.set(catName(data, t), (m.get(catName(data, t)) ?? 0) + Number(t.amount)); return m; };
    const cm = byCat(curTx), pm = byCat(prevTx);
    // เทียบแบบเฉลี่ยต่อวัน เพื่อไม่ให้เดือนที่ยังไม่จบดูน้อยกว่าจริง
    const changes = [...new Set([...cm.keys(), ...pm.keys()])].map((k) => ({ k, cur: cm.get(k) ?? 0, prev: pm.get(k) ?? 0, d: round2((cm.get(k) ?? 0) / day - (pm.get(k) ?? 0) / daysInMonth(prev)) * 30 }))
      .filter((x) => x.d > 0 && x.cur > 0).sort((a, b) => b.d - a.d).slice(0, 3);
    const d30 = new Date(now); d30.setDate(d30.getDate() - 30);
    const small = new Map<string, { n: number; s: number }>();
    for (const t of exp.filter((t) => new Date(t.occurred_at) >= d30 && Number(t.amount) <= 200)) { const k = catName(data, t); const o = small.get(k) ?? { n: 0, s: 0 }; o.n++; o.s += Number(t.amount); small.set(k, o); }
    const latte = [...small.entries()].filter(([, o]) => o.n >= 6).sort((a, b) => b[1].s - a[1].s).slice(0, 3);
    const notes = new Map<string, number>();
    for (const t of last90) { const n = (t.note ?? '').trim(); if (n) notes.set(n, (notes.get(n) ?? 0) + Number(t.amount)); }
    const topNotes = [...notes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const spentDays = new Set(curTx.map((t) => toDateKey(new Date(t.occurred_at))));
    const noSpend = Array.from({ length: day }, (_, i) => `${cur}-${String(i + 1).padStart(2, '0')}`).filter((k) => !spentDays.has(k)).length;
    const inc = totals(data.transactions.filter((t) => txMonthKey(t.occurred_at) === cur)).income;
    return { perDayCur, perDayPrev, wdAvg, topWd, changes, latte, topNotes, noSpend, day, curSum, inc };
  }, [data]);

  if (!data.transactions.some((t) => t.type === 'expense')) return <div><PageHeader title="วิเคราะห์การใช้เงิน" back /><Empty title="ยังไม่มีรายจ่าย" text="จดรายจ่ายสักพัก แล้วแอปจะวิเคราะห์ให้" /></div>;
  const diff = r.perDayCur - r.perDayPrev;
  return (
    <div className="space-y-4">
      <PageHeader title="วิเคราะห์การใช้เงิน" back />
      <Card>
        <p className="text-sm text-neutral-500">เดือนนี้ใช้เฉลี่ยวันละ</p>
        <p className="num text-3xl font-bold"><Money value={r.perDayCur} /> <span className="text-base font-medium text-neutral-500">บาท</span></p>
        {r.perDayPrev > 0 && <p className={`text-sm ${diff > 0 ? 'text-amber-600' : 'text-brand-600 dark:text-brand-300'}`}>{diff > 0 ? 'มากกว่า' : 'น้อยกว่า'}เดือนก่อน {money(Math.abs(diff))} บาท/วัน (เดือนก่อน {money(r.perDayPrev)})</p>}
        <p className="mt-1 text-xs text-neutral-500">วันที่ไม่ได้ใช้เงินเดือนนี้ {r.noSpend} จาก {r.day} วัน{r.inc > 0 ? ` · ใช้ไป ${Math.round((r.curSum / r.inc) * 100)}% ของรายรับเดือนนี้` : ''}</p>
      </Card>
      <Card>
        <h2 className="mb-1 font-semibold">วันไหนใช้เงินเยอะ</h2>
        <p className="mb-2 text-xs text-neutral-500">เฉลี่ยต่อวัน 90 วันล่าสุด · กดแท่งเพื่อดูยอด</p>
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={r.wdAvg} margin={{ left: 0, right: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="currentColor" opacity={0.6} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgb(var(--b-400) / .08)' }} contentStyle={tip} formatter={(v: number) => [hide ? '••••' : `${money(v)} บาท`, 'เฉลี่ย']} />
              <Bar isAnimationActive={chartAnim()} dataKey="v" radius={[8, 8, 4, 4]} animationDuration={700}>{r.wdAvg.map((w) => <Cell key={w.name} fill={w.name === r.topWd.name ? 'rgb(var(--b-400))' : 'rgb(var(--b-400) / .35)'} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {r.topWd.v > 0 && <p className="text-sm">ใช้เงินมากสุดวัน{r.topWd.name === 'อา.' ? 'อาทิตย์' : `${r.topWd.name}`} เฉลี่ย {money(r.topWd.v)} บาท</p>}
      </Card>
      {r.changes.length > 0 && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><TrendingUp size={18} className="text-amber-500" />หมวดที่ใช้เพิ่มขึ้น</h2>
          <ul className="space-y-2 text-sm">{r.changes.map((c) => <li key={c.k} className="flex justify-between gap-2"><span>{c.k}</span><span className="num text-amber-600">+{money(c.d)} บาท/เดือน</span></li>)}</ul>
          <p className="mt-2 text-xs text-neutral-500">เทียบอัตราต่อวันเดือนนี้กับเดือนก่อน</p>
        </Card>
      )}
      {r.latte.length > 0 && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><Coffee size={18} className="text-brand-500" />ค่าเล็กน้อยที่รวมแล้วเยอะ</h2>
          <ul className="space-y-2 text-sm">{r.latte.map(([k, o]) => <li key={k} className="flex justify-between gap-2"><span>{k} · {o.n} ครั้ง</span><Money value={o.s} className="num font-semibold" /></li>)}</ul>
          <p className="mt-2 text-xs text-neutral-500">รายการครั้งละไม่เกิน 200 บาท ใน 30 วันล่าสุด</p>
        </Card>
      )}
      {r.topNotes.length > 0 && (
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><Store size={18} className="text-sky-500" />จ่ายให้ใครบ่อย (จากหมายเหตุ)</h2>
          <ul className="space-y-2 text-sm">{r.topNotes.map(([k, v]) => <li key={k} className="flex justify-between gap-2"><span className="truncate">{k}</span><Money value={v} className="num font-semibold" /></li>)}</ul>
        </Card>
      )}
    </div>
  );
}

const TABLE_TH: Record<string, string> = { transactions: 'รายการรายรับรายจ่าย', debts: 'หนี้', debt_payments: 'การชำระหนี้', savings_goals: 'เป้าหมายเงินออม', savings_transactions: 'เงินออม', budgets: 'งบประมาณ', bills: 'บิลประจำ', wallets: 'บัญชี', wallet_transfers: 'การโอน' };
const ACT_TH: Record<string, string> = { insert: 'เพิ่ม', update: 'แก้ไข', delete: 'ลบ' };
interface AuditRow { id: number; table_name: string; action: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; at: string }

/** ประวัติการแก้ไข (อ่านอย่างเดียว ฐานข้อมูลบันทึกเอง) */
export function AuditPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!user) return;
    void supabase.from('audit_log').select('id,table_name,action,old_data,new_data,at').order('at', { ascending: false }).limit(200)
      .then(({ data, error }) => { if (error) { setMissing(true); setRows([]); } else setRows((data ?? []) as AuditRow[]); });
  }, [user]);
  const label = (r: AuditRow) => {
    const o = r.new_data ?? r.old_data ?? {};
    const amt = o.amount != null ? ` ${money(Number(o.amount))} บาท` : '';
    const name = (o.note ?? o.name ?? o.creditor_name ?? '') as string;
    let change = '';
    if (r.action === 'update' && r.old_data && r.new_data) {
      const keys = Object.keys(r.new_data).filter((k) => !['updated_at', 'created_at'].includes(k) && JSON.stringify(r.new_data![k]) !== JSON.stringify(r.old_data![k]));
      if (r.old_data.amount !== r.new_data.amount && keys.includes('amount')) change = ` (จาก ${money(Number(r.old_data.amount))})`;
      else if (keys.length) change = ` (${keys.length} ช่อง)`;
    }
    return `${ACT_TH[r.action] ?? r.action}${TABLE_TH[r.table_name] ?? r.table_name}${name ? ` "${String(name).slice(0, 40)}"` : ''}${amt}${change}`;
  };
  return (
    <div className="space-y-3">
      <PageHeader title="ประวัติการแก้ไข" back />
      {rows === null ? <Card className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</Card>
        : missing ? <Empty title="ยังไม่ได้เปิดประวัติการแก้ไข" text="รันไฟล์ migration_005.sql ใน Supabase ก่อน หลังจากนั้นทุกการเพิ่ม แก้ไข ลบ จะถูกบันทึกอัตโนมัติ" />
        : rows.length === 0 ? <Empty title="ยังไม่มีประวัติ" text="ประวัติจะเริ่มบันทึกหลังรัน migration_005.sql" />
        : (
          <Card>
            <ul className="divide-y divide-black/5 dark:divide-white/5">
              {rows.map((r) => (
                <li key={r.id} className="flex items-start gap-3 py-2.5">
                  <History size={16} className={`mt-0.5 flex-none ${r.action === 'delete' ? 'text-rose-500' : r.action === 'update' ? 'text-amber-500' : 'text-brand-500'}`} />
                  <span className="min-w-0 flex-1 text-sm"><span className="block">{label(r)}</span><span className="text-xs text-neutral-500">{fmtDate(r.at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-neutral-500">แสดง 200 รายการล่าสุด ประวัตินี้แก้หรือลบไม่ได้</p>
          </Card>
        )}
    </div>
  );
}
