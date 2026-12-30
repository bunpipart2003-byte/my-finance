import { useState } from 'react';
import { chartAnim } from '../lib/chartAnim';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { Button, Card, ConfirmButton, Empty, Field, Input, Money, MoneyInput, PageHeader, Select, Sheet } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { KIND_LABEL, investTotals, useHoldings, type Holding, type InvestKind } from '../lib/investments';
import { netWorth } from '../lib/calc';
import { clsx, parseAmount, uuid } from '../lib/format';

const COLORS = ['rgb(var(--b-400))', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'];
const pctText = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;

/** การลงทุน: กรอกเองทั้งหมด ไม่เชื่อมแอปลงทุน ไม่ดึงราคาอัตโนมัติ */
export function Investments() {
  const { user } = useAuth();
  const { data } = useData();
  const { list, save } = useHoldings(user?.id);
  const [edit, setEdit] = useState<Holding | 'new' | null>(null);
  const [quick, setQuick] = useState<Holding | null>(null);
  const t = investTotals(list);
  const nw = netWorth(data);
  const total = nw.net + t.value;
  return (
    <div className="space-y-4">
      <PageHeader title="การลงทุน" back add={{ label: 'เพิ่ม', onClick: () => setEdit('new') }} />
      <Card media="card_home_other">
        <p className="text-sm text-neutral-500">มูลค่าการลงทุนรวม</p>
        <p className="num text-[32px] font-extrabold leading-tight text-brand-700 dark:text-brand-300"><Money value={t.value} animate /> <span className="text-base font-semibold text-neutral-400">฿</span></p>
        {list.length > 0 && (
          <p className={clsx('mt-1 flex items-center gap-1 text-sm font-semibold', t.gain >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300')}>
            {t.gain >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}<Money value={t.gain} sign /> บาท ({pctText(t.pct)}) จากต้นทุน <Money value={t.cost} /> บาท
          </p>
        )}
        <div className="mt-3 rounded-2xl bg-brand-500/10 p-3">
          <p className="text-xs text-brand-800 dark:text-brand-200">ทรัพย์สินสุทธิรวมการลงทุน (เงินทุกบัญชี + เงินออม + การลงทุน − หนี้คงเหลือ)</p>
          <p className={clsx('num text-2xl font-black', total < 0 ? 'text-rose-600' : 'text-brand-700 dark:text-brand-300')}><Money value={total} /> ฿</p>
          <p className="mt-1 text-xs text-neutral-500">ไม่รวมการลงทุน <Money value={nw.net} /> บาท</p>
        </div>
      </Card>

      {t.byKind.length > 0 && (
        <Card>
          <p className="mb-2 font-semibold">สัดส่วนการลงทุน</p>
          <div className="flex items-center gap-4">
            <div className="h-32 w-32 flex-none">
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie isAnimationActive={chartAnim()} data={t.byKind} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="100%" paddingAngle={3} stroke="none">{t.byKind.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie></PieChart></ResponsiveContainer>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5 text-sm">
              {t.byKind.map((k, i) => (
                <p key={k.kind} className="flex items-center gap-2"><span className="h-3 w-3 flex-none rounded-full" style={{ background: COLORS[i % COLORS.length] }} /><span className="flex-1">{k.name}</span><b className="num">{((k.value / t.value) * 100).toFixed(1)}%</b></p>
              ))}
            </div>
          </div>
        </Card>
      )}

      {list.length === 0 ? (
        <Empty title="ยังไม่มีรายการลงทุน" text="เพิ่มหุ้น กองทุน หรือทองที่ถืออยู่ แล้วอัปเดตมูลค่าเองเมื่อราคาเปลี่ยน" action={<Button onClick={() => setEdit('new')}>+ เพิ่มการลงทุน</Button>} />
      ) : (
        <div className="space-y-2.5">
          {[...list].sort((a, b) => b.value - a.value).map((h) => {
            const g = h.value - h.cost, p = h.cost > 0 ? (g / h.cost) * 100 : 0;
            return (
              <Card key={h.id} onClick={() => setEdit(h)} className="!p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{h.name}</p>
                    <p className="text-xs text-neutral-500">{KIND_LABEL[h.kind]}{h.platform ? ` · ${h.platform}` : ''}{h.units != null ? ` · ${h.units.toLocaleString('th-TH', { maximumFractionDigits: 6 })} หน่วย` : ''}</p>
                  </div>
                  <div className="text-right">
                    <p className="num font-bold"><Money value={h.value} /></p>
                    <p className={clsx('num text-xs font-semibold', g >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300')}><Money value={g} sign /> ({pctText(p)})</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                  <span>อัปเดตมูลค่า {new Date(h.updated_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}</span>
                  <span role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setQuick(h); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setQuick(h); } }} className="flex items-center gap-1 rounded-full bg-brand-500/10 px-2.5 py-1 font-semibold text-brand-700 dark:text-brand-300"><RefreshCw size={13} />อัปเดตมูลค่า</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p className="px-1 text-xs text-neutral-500">ข้อมูลการลงทุนเก็บในมือถือเครื่องนี้ และอยู่ในไฟล์สำรองข้อมูลกับสำรองอัตโนมัติ ถ้าลบแอปหรือเปลี่ยนเครื่อง ให้กู้คืนจากไฟล์สำรอง แอปไม่ได้เชื่อมกับแอปลงทุนและไม่ดึงราคาเอง</p>
      <HoldingForm item={edit} onClose={() => setEdit(null)} onSave={(h) => { save([...list.filter((x) => x.id !== h.id), h]); }} onDelete={(id) => save(list.filter((x) => x.id !== id))} />
      <QuickValue item={quick} onClose={() => setQuick(null)} onSave={(h) => save(list.map((x) => (x.id === h.id ? h : x)))} />
    </div>
  );
}

function HoldingForm({ item, onClose, onSave, onDelete }: { item: Holding | 'new' | null; onClose: () => void; onSave: (h: Holding) => void; onDelete: (id: string) => void }) {
  const { toast } = useUi();
  const init = item && item !== 'new' ? item : null;
  const [f, setF] = useState({ name: '', kind: 'fund' as InvestKind, platform: '', units: '', cost: '', value: '' });
  const [err, setErr] = useState<string | null>(null);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const k = item === null ? null : init?.id ?? 'new';
  if (k !== lastKey) { setLastKey(k); setErr(null); setF(init ? { name: init.name, kind: init.kind, platform: init.platform, units: init.units == null ? '' : String(init.units), cost: String(init.cost), value: String(init.value) } : { name: '', kind: 'fund', platform: '', units: '', cost: '', value: '' }); }
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = parseAmount(f.cost), value = parseAmount(f.value), units = f.units.trim() ? Number(f.units.replace(/,/g, '')) : null;
    if (!f.name.trim()) return setErr('กรุณาใส่ชื่อ');
    if (!f.cost.trim() || Number.isNaN(cost) || cost < 0) return setErr('กรุณาใส่ต้นทุนรวมให้ถูกต้อง');
    if (!f.value.trim() || Number.isNaN(value) || value < 0) return setErr('กรุณาใส่มูลค่าปัจจุบันให้ถูกต้อง');
    if (units != null && (!Number.isFinite(units) || units < 0)) return setErr('จำนวนหน่วยไม่ถูกต้อง');
    const valueChanged = !init || init.value !== value;
    onSave({ id: init?.id ?? uuid(), name: f.name.trim().slice(0, 60), kind: f.kind, platform: f.platform.trim().slice(0, 30), units, cost, value, updated_at: valueChanged ? new Date().toISOString() : init!.updated_at });
    toast(init ? 'แก้ไขการลงทุนแล้ว' : 'เพิ่มการลงทุนแล้ว');
    onClose();
  };
  return (
    <Sheet open={item !== null} onClose={onClose} title={init ? 'แก้ไขการลงทุน' : 'เพิ่มการลงทุน'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="ชื่อ"><Input value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="เช่น กองทุน S&P500, หุ้น PTT, ทองคำแท่ง" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="ประเภท"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as InvestKind })}>{(Object.keys(KIND_LABEL) as InvestKind[]).map((x) => <option key={x} value={x}>{KIND_LABEL[x]}</option>)}</Select></Field>
          <Field label="ถือที่ (ไม่บังคับ)"><Input value={f.platform} maxLength={30} onChange={(e) => setF({ ...f, platform: e.target.value })} placeholder="เช่น Dime!" /></Field>
        </div>
        <Field label="จำนวนหน่วย (ไม่บังคับ)"><Input inputMode="decimal" value={f.units} onChange={(e) => setF({ ...f, units: e.target.value })} placeholder="เช่น 125.5" /></Field>
        <Field label="ต้นทุนรวม (บาท)"><MoneyInput value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
        <Field label="มูลค่าปัจจุบัน (บาท)" hint="ดูจากแอปที่ถือ แล้วกรอกเอง"><MoneyInput value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        {err && <p className="text-sm text-rose-500">{err}</p>}
        <div className="flex gap-2">
          {init && <ConfirmButton className="flex-1" onConfirm={() => { onDelete(init.id); toast('ลบรายการลงทุนแล้ว'); onClose(); }}>ลบ</ConfirmButton>}
          <Button type="submit" className="flex-[2]">บันทึก</Button>
        </div>
      </form>
    </Sheet>
  );
}

function QuickValue({ item, onClose, onSave }: { item: Holding | null; onClose: () => void; onSave: (h: Holding) => void }) {
  const { toast } = useUi();
  const [v, setV] = useState('');
  const [id, setId] = useState<string | null>(null);
  if ((item?.id ?? null) !== id) { setId(item?.id ?? null); setV(item ? String(item.value) : ''); }
  return (
    <Sheet open={!!item} onClose={onClose} title={item ? `อัปเดตมูลค่า ${item.name}` : 'อัปเดตมูลค่า'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const n = parseAmount(v); if (!item || !v.trim() || Number.isNaN(n) || n < 0) return toast('กรุณาใส่มูลค่าให้ถูกต้อง', 'err'); onSave({ ...item, value: n, updated_at: new Date().toISOString() }); toast('อัปเดตมูลค่าแล้ว'); onClose(); }}>
        <Field label="มูลค่าปัจจุบัน (บาท)"><MoneyInput autoFocus value={v} onChange={(e) => setV(e.target.value)} /></Field>
        <Button type="submit" block>บันทึกมูลค่า</Button>
      </form>
    </Sheet>
  );
}
