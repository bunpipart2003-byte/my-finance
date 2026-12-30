import { Award, BadgeCheck, BookOpenCheck, Crown, Flame, Footprints, Gauge, HandCoins, Lock, NotebookPen, PiggyBank, Sparkles, Star, Target, Trophy, type LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = { BadgeCheck, BookOpenCheck, Crown, Flame, Footprints, Gauge, HandCoins, NotebookPen, PiggyBank, Sparkles, Star, Target, Trophy };
import { clsx } from '../lib/format';
import { useGrown, type Glow } from './ui';

const C: Record<Glow, string> = {
  green: 'text-neon-green bg-neon-green/10 ring-neon-green/40 shadow-[0_0_18px_-4px_rgba(43,255,136,.8)]',
  purple: 'text-neon-purple bg-neon-purple/10 ring-neon-purple/40 shadow-[0_0_18px_-4px_rgba(178,107,255,.8)]',
  cyan: 'text-neon-cyan bg-neon-cyan/10 ring-neon-cyan/40 shadow-[0_0_18px_-4px_rgba(45,226,255,.8)]',
  pink: 'text-neon-pink bg-neon-pink/10 ring-neon-pink/40 shadow-[0_0_18px_-4px_rgba(255,79,216,.8)]',
  yellow: 'text-neon-yellow bg-neon-yellow/10 ring-neon-yellow/40 shadow-[0_0_18px_-4px_rgba(255,210,63,.8)]',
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
      <div className="h-full rounded-full bg-gradient-to-r from-neon-purple via-neon-cyan to-neon-green shadow-[0_0_14px_rgba(45,226,255,.8)] transition-[width] duration-1000 ease-out" style={{ width: `${grown ? Math.min(100, pct) : 0}%` }} />
    </div>
  );
}

export function StreakDots({ week }: { week: { key: string; done: boolean }[] }) {
  const days = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
  return (
    <div className="flex justify-between gap-1">
      {week.map((d) => (
        <div key={d.key} className="flex flex-col items-center gap-1">
          <span className={clsx('grid h-8 w-8 place-items-center rounded-full', d.done ? 'bg-neon-yellow/15 text-neon-yellow shadow-[0_0_12px_-2px_rgba(255,210,63,.9)]' : 'bg-black/5 text-neutral-400 dark:bg-white/5 dark:text-neutral-600')}>
            <Flame size={16} />
          </span>
          <span className="text-[10px] text-neutral-500">{days[new Date(d.key + 'T00:00').getDay()]}</span>
        </div>
      ))}
    </div>
  );
}
