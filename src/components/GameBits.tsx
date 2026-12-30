import { Award, BadgeCheck, BookOpenCheck, Crown, Flame, Footprints, Gauge, HandCoins, Lock, NotebookPen, PiggyBank, Sparkles, Star, Target, Trophy, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { BadgeCheck, BookOpenCheck, Crown, Flame, Footprints, Gauge, HandCoins, NotebookPen, PiggyBank, Sparkles, Star, Target, Trophy };
import { clsx } from '../lib/format';
import { useGrown, type Glow } from './ui';

const C: Record<Glow, string> = {
  green: 'text-neon-green bg-neon-green/10 ring-neon-green/40',
  purple: 'text-neon-purple bg-neon-purple/10 ring-neon-purple/40',
  cyan: 'text-neon-cyan bg-neon-cyan/10 ring-neon-cyan/40',
  pink: 'text-neon-pink bg-neon-pink/10 ring-neon-pink/40',
  yellow: 'text-neon-yellow bg-neon-yellow/10 ring-neon-yellow/40',
};

export function BadgeIcon({ icon, color, locked, size = 56 }: { icon: string; color: Glow; locked?: boolean; size?: number }) {
  const Icon = ICONS[icon] ?? Award;
  return (
    <span className={clsx('grid place-items-center rounded-2xl ring-1', locked ? 'bg-black/5 text-neutral-400 ring-black/10 dark:bg-white/5 dark:text-neutral-600 dark:ring-white/10' : C[color])} style={{ width: size, height: size }}>
      {locked ? <Lock size={size * 0.4} /> : <Icon size={size * 0.46} />}
    </span>
  );
}

export function XpBar({ pct }: { pct: number }) {
  const grown = useGrown();
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
      <div className="h-full rounded-full bg-amber-400 transition-[width] duration-1000 ease-out" style={{ width: `${grown ? Math.min(100, pct) : 0}%` }} />
    </div>
  );
}

export function StreakDots({ week }: { week: { key: string; done: boolean }[] }) {
  const days = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
  return (
    <div className="flex justify-between gap-1">
      {week.map((d) => (
        <div key={d.key} className="flex flex-col items-center gap-1">
          <span className={clsx('grid h-8 w-8 place-items-center rounded-full', d.done ? 'bg-amber-400 text-white' : 'bg-black/5 text-neutral-400 dark:bg-white/5 dark:text-neutral-600')}>
            <Flame size={16} className={d.done ? 'fill-white' : ''} />
          </span>
          <span className="text-[10px] text-neutral-500">{days[new Date(d.key + 'T00:00').getDay()]}</span>
        </div>
      ))}
    </div>
  );
}
