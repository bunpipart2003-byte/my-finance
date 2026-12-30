import { useEffect, useMemo, useState } from 'react';
import { Ban, Check, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useUi } from '../context/UiContext';
import { Button, Card } from './ui';
import { sget, sset } from '../lib/security';
import { clsx, toDateKey } from '../lib/format';
import { tap } from '../lib/haptics';

const GOALS = [3, 7, 14, 30];
type Ch = { start: string; goal: number } | null;

/** ท้าไม่ใช้เงิน: นับจากรายจ่ายจริง (ไม่นับบิลประจำที่บันทึกด้วยชื่อบิล) ไม่ยุ่งกับยอดเงิน */
export function NoSpendCard() {
  const { data, walletReady, saveProfile } = useData();
  const { toast, celebrate } = useUi();
  const [local, setLocal] = useState<Ch | undefined>(undefined);
  useEffect(() => { void sget('no_spend').then((v) => { try { setLocal(v ? JSON.parse(v) : null); } catch { setLocal(null); } }); }, []);
  const ch: Ch = (walletReady ? data.profile?.no_spend : local) ?? null;
  const bills = useMemo(() => new Set(data.bills.map((b) => b.name.trim())), [data.bills]);
  const spent = useMemo(() => new Set(data.transactions.filter((t) => t.type === 'expense' && !bills.has((t.note ?? '').trim())).map((t) => toDateKey(new Date(t.occurred_at)))), [data.transactions, bills]);
  const today = toDateKey(new Date());
  const streak = useMemo(() => { let n = 0; const d = new Date(); if (spent.has(toDateKey(d))) return 0; while (n < 365 && !spent.has(toDateKey(d))) { n++; d.setDate(d.getDate() - 1); } return n; }, [spent]);
  const days = useMemo(() => {
    if (!ch) return [];
    return Array.from({ length: ch.goal }, (_, i) => { const d = new Date(ch.start + 'T00:00'); d.setDate(d.getDate() + i); const k = toDateKey(d); return { k, state: k > today ? 'future' : spent.has(k) ? 'spent' : 'clean' }; });
  }, [ch, spent, today]);
  const clean = days.filter((d) => d.state === 'clean').length, broke = days.filter((d) => d.state === 'spent').length;
  const finished = !!ch && days.length > 0 && days[days.length - 1].k <= today;

  async function save(v: Ch) {
    try { if (walletReady) await saveProfile({ no_spend: v }); else { await sset('no_spend', v ? JSON.stringify(v) : ''); setLocal(v); } tap(); }
    catch { toast('บันทึกไม่สำเร็จ', 'err'); }
  }
  useEffect(() => { if (finished && broke === 0 && ch) celebrate({ kind: 'big', title: 'ท้าไม่ใช้เงินสำเร็จ!', text: `ไม่ใช้เงินครบ ${ch.goal} วัน` }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [finished]);

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold"><Ban size={18} className="text-brand-500" />ท้าไม่ใช้เงิน</h2>
        <span className="text-xs text-neutral-500">ไม่ใช้เงินติดกัน {streak} วัน</span>
      </div>
      {!ch ? (
        <>
          <p className="mt-1 text-sm text-neutral-500">เลือกจำนวนวันที่จะไม่จ่ายเงินเลย (บิลประจำไม่นับ)</p>
          <div className="mt-3 grid grid-cols-4 gap-2">{GOALS.map((g) => <Button key={g} variant="soft" onClick={() => save({ start: today, goal: g })}>{g} วัน</Button>)}</div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm">{finished ? (broke === 0 ? `สำเร็จ! ไม่ใช้เงินครบ ${ch.goal} วัน` : `จบแล้ว ไม่ใช้เงิน ${clean} จาก ${ch.goal} วัน`) : `วันที่ไม่ใช้เงิน ${clean} จาก ${ch.goal} วัน${broke ? ` · ใช้ไป ${broke} วัน` : ''}`}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {days.map((d, i) => (
              <span key={d.k} title={d.k} className={clsx('grid h-8 w-8 place-items-center rounded-xl text-[11px] font-semibold', d.state === 'clean' ? 'bg-brand-500 text-white' : d.state === 'spent' ? 'bg-rose-500/15 text-rose-500' : 'bg-black/5 text-neutral-400 dark:bg-white/5')}>
                {d.state === 'clean' ? <Check size={14} /> : d.state === 'spent' ? <X size={14} /> : i + 1}
              </span>
            ))}
          </div>
          <button className="mt-3 text-sm text-neutral-500" onClick={() => save(null)}>{finished ? 'เริ่มใหม่' : 'เลิกท้า'}</button>
        </>
      )}
    </Card>
  );
}
