import { NavLink, Outlet } from 'react-router-dom';
import { ArrowLeftRight, ChartPie, House, Settings, Wallet } from 'lucide-react';
import { clsx } from '../lib/format';

const ITEMS = [
  { to: '/', label: 'หน้าหลัก', icon: House, end: true },
  { to: '/transactions', label: 'รายรับ-รายจ่าย', icon: ArrowLeftRight },
  { to: '/debts', label: 'หนี้สิน', icon: Wallet },
  { to: '/reports', label: 'รายงาน', icon: ChartPie },
  { to: '/settings', label: 'ตั้งค่า', icon: Settings },
];

export function Layout() {
  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900 dark:bg-ink-900 dark:text-white">
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-[max(1rem,env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-white/10 dark:bg-ink-900/95" aria-label="เมนูหลัก">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => clsx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-brand-600 dark:text-brand-300' : 'text-neutral-500')}>
              <Icon size={22} strokeWidth={2} />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
