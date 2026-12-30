import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PullToRefresh } from './PullToRefresh';
import { ArrowLeftRight, Gem, House, Target, Wallet } from 'lucide-react';
import { clsx } from '../lib/format';

const ITEMS = [
  { to: '/', label: 'หน้าหลัก', icon: House, end: true },
  { to: '/transactions', label: 'รายการ', icon: ArrowLeftRight },
  { to: '/goals', label: 'เป้าหมาย', icon: Target },
  { to: '/debts', label: 'หนี้สิน', icon: Wallet },
  { to: '/rewards', label: 'รางวัล', icon: Gem },
];

export function Layout() {
  const loc = useLocation();
  return (
    <div className="min-h-screen text-neutral-800 dark:text-neutral-100">
      <main className="mx-auto max-w-2xl px-4 pb-36 pt-[max(1rem,env(safe-area-inset-top))]">
        <PullToRefresh />
        <div key={loc.pathname} className="animate-page">
          <Outlet />
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.6rem,env(safe-area-inset-bottom))]" aria-label="เมนูหลัก">
        <div className="mx-auto grid max-w-md grid-cols-5 rounded-[26px] bg-white/95 p-1.5 shadow-[0_10px_30px_-12px_rgba(60,50,30,.35)] ring-1 ring-black/5 backdrop-blur dark:bg-ink-850/95 dark:ring-white/5">
          {ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => clsx('press flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition',
                isActive ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' : 'text-neutral-400')}>
              <Icon size={21} strokeWidth={2.2} />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
