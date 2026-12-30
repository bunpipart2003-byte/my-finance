import { useState } from 'react';
import { Check, Flame, Gift, Sparkles } from 'lucide-react';
import { useData } from '../context/DataContext';
import { Button, Card, PageHeader, Seg, Sheet } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { BadgeIcon, StreakDots, XpBar } from '../components/GameBits';
import { useClaimMission, useGameState } from '../lib/useGame';
import { missionClaimed, type Badge } from '../lib/game';
import { fmtDate } from '../lib/format';
import { NoSpendCard } from '../components/NoSpend';

export function Rewards() {
  const { data } = useData();
  const g = useGameState();
  const claim = useClaimMission();
  const [tab, setTab] = useState<'daily' | 'weekly'>('daily');
  const [badge, setBadge] = useState<{ b: Badge; at: string | null } | null>(null);
  const list = g.missions.filter((m) => m.scope === tab);
  const unlocked = g.badges.filter((b) => b.unlocked).length;

  if (!g.ready) return (
    <div>
      <PageHeader title="รางวัล" />
      <Card glow="yellow"><p className="font-semibold">ยังเปิดระบบรางวัลไม่ได้</p><p className="mt-1 text-sm text-neutral-500">ให้รันไฟล์ migration_002.sql ใน Supabase ก่อน (ดูวิธีในคู่มือ) แล้วปิดเปิดแอปใหม่</p></Card>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="รางวัล" />
      <Card glow="purple" className="overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="relative flex-none"><Mascot mood={g.streak.doneToday ? 'happy' : 'encourage'} size={84} /><span className="absolute -bottom-1 -right-1 grid h-9 min-w-9 place-items-center rounded-xl bg-brand-500 px-1.5 font-game text-lg font-black text-white ring-4 ring-white dark:ring-ink-850">{g.level.level}</span></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-neutral-500">เลเวล {g.level.level}</p>
            <p className="text-lg font-bold">{g.level.title}</p>
            <div className="mt-2"><XpBar pct={g.level.pct} /></div>
            <p className="mt-1 font-game text-xs text-neutral-500">{g.level.into} / {g.level.need} XP · รวม {g.xp} XP</p>
          </div>
        </div>
      </Card>
      <NoSpendCard />

      <Card glow="yellow">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2"><Flame className="fill-amber-400 text-amber-500" /><span className="font-semibold">สตรีกรายวัน</span></div>
          <span className="font-game text-2xl font-black text-amber-500">{g.streak.current} <span className="text-sm">วัน</span></span>
        </div>
        <StreakDots week={g.streak.week} />
        <p className="mt-3 text-xs text-neutral-500">{g.streak.doneToday ? 'วันนี้จดแล้ว ' : 'จดอะไรก็ได้วันนี้เพื่อต่อสตรีก '}· สถิติสูงสุด {g.streak.best} วัน</p>
      </Card>

      <section>
        <h2 className="mb-2 flex items-center gap-2 px-1 font-semibold"><Gift size={18} className="text-neon-pink" />ภารกิจ</h2>
        <Seg value={tab} onChange={setTab} options={[{ value: 'daily', label: 'รายวัน' }, { value: 'weekly', label: 'รายสัปดาห์' }]} />
        <div className="space-y-2">
          {list.map((m) => {
            const done = m.progress >= m.goal, got = missionClaimed(data, m);
            return (
              <Card key={m.code} glow={got ? 'green' : done ? 'yellow' : 'cyan'} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{m.title}</p>
                  <p className="text-xs text-neutral-500">{m.hint}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"><div className="h-full rounded-full bg-brand-500 transition-[width] duration-700" style={{ width: `${(m.progress / m.goal) * 100}%` }} /></div>
                  <p className="mt-1 font-game text-[11px] text-neutral-500">{m.progress}/{m.goal}</p>
                </div>
                {got ? <span className="flex items-center gap-1 text-sm font-semibold text-neon-green"><Check size={16} />รับแล้ว</span>
                  : <Button variant={done ? 'primary' : 'ghost'} disabled={!done} className="h-11 px-4 text-sm" onClick={() => claim(m)}>{done ? `รับ +${m.xp}` : `+${m.xp} XP`}</Button>}
              </Card>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 flex items-center gap-2 px-1 font-semibold"><Sparkles size={18} className="text-neon-yellow" />เหรียญรางวัล <span className="text-sm font-normal text-neutral-500">{unlocked}/{g.badges.length}</span></h2>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {g.badges.map(({ badge: b, unlocked: u }) => (
            <button key={b.code} onClick={() => setBadge({ b, at: u?.created_at ?? null })} className="press neon flex flex-col items-center gap-2 p-3 text-center" >
              <BadgeIcon icon={b.icon} color={b.color} locked={!u} />
              <span className={`text-xs font-semibold leading-tight ${u ? '' : 'text-neutral-500'}`}>{b.title}</span>
            </button>
          ))}
        </div>
      </section>
      <p className="px-1 text-xs text-neutral-500">XP และรางวัลเป็นแต้มในเกมเท่านั้น ไม่มีผลกับยอดเงินจริง</p>

      <Sheet open={!!badge} onClose={() => setBadge(null)} title="เหรียญรางวัล">
        {badge && (
          <div className="flex flex-col items-center gap-3 pb-2 text-center">
            <BadgeIcon icon={badge.b.icon} color={badge.b.color} locked={!badge.at} size={88} />
            <p className="text-xl font-bold">{badge.b.title}</p>
            <p className="text-neutral-500">{badge.b.desc}</p>
            {badge.b.xp > 0 && <p className="font-game font-black text-amber-500">+{badge.b.xp} XP</p>}
            <p className="text-sm text-neutral-500">{badge.at ? `ปลดล็อกเมื่อ ${fmtDate(badge.at)}` : 'ยังไม่ปลดล็อก'}</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
