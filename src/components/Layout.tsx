import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PullToRefresh } from './PullToRefresh';
import { ArrowLeftRight, BarChart3, CalendarDays, House, LayoutGrid, LineChart, LogOut, Palette, PiggyBank, Plus, Settings, Target, TrendingUp, Wallet, WalletCards } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ui';
import { useState } from 'react';
import { QuickAdd } from './forms/QuickAdd';
import { useData } from '../context/DataContext';
import { WifiOff } from 'lucide-react';
import { clsx } from '../lib/format';
import { pageSlot } from '../lib/media';
import { useMedia } from '../context/MediaContext';
import { MediaLayer } from './Media';

const ITEMS = [
  { to: '/', label: 'หน้าหลัก', icon: House, end: true },
  { to: '/transactions', label: 'รายการ', icon: ArrowLeftRight },
  null, // ปุ่มเพิ่มรายการตรงกลาง
  { to: '/debts', label: 'หนี้สิน', icon: Wallet },
  { to: '/tools', label: 'เมนู', icon: LayoutGrid },
];

// เมนูด้านข้างบนจอคอม (กว้าง 1024px ขึ้นไป) แบ่งเป็นกลุ่ม บนมือถือยังใช้แถบล่างเหมือนเดิม
const SIDE: { title: string; items: { to: string; label: string; icon: typeof House; end?: boolean }[] }[] = [
  { title: 'ภาพรวม', items: [
    { to: '/', label: 'หน้าหลัก', icon: House, end: true },
    { to: '/transactions', label: 'รายรับ-รายจ่าย', icon: ArrowLeftRight },
    { to: '/calendar', label: 'ปฏิทิน', icon: CalendarDays },
    { to: '/reports', label: 'รายงาน', icon: BarChart3 },
  ] },
  { title: 'วางแผน', items: [
    { to: '/budgets', label: 'งบประมาณ', icon: Target },
    { to: '/forecast', label: 'คาดการณ์', icon: LineChart },
    { to: '/goals', label: 'เป้าหมายออม', icon: PiggyBank },
    { to: '/investments', label: 'การลงทุน', icon: TrendingUp },
  ] },
  { title: 'หนี้และบัญชี', items: [
    { to: '/debts', label: 'หนี้สิน', icon: Wallet },
    { to: '/wallets', label: 'บัญชี', icon: WalletCards },
    { to: '/tools', label: 'เมนูทั้งหมด', icon: LayoutGrid },
  ] },
];

function SideNav({ onAdd }: { onAdd: () => void }) {
  const { data } = useData();
  const { signOut } = useAuth();
  const link = ({ isActive }: { isActive: boolean }) => clsx('flex h-9 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors', isActive ? 'bg-brand-500/10 text-brand-700 dark:bg-brand-300/[.14] dark:text-brand-200' : 'text-neutral-600 hover:bg-black/5 dark:text-[#b8c9dc] dark:hover:bg-white/[.06]');
  return (
    <aside className="glass-nav fixed inset-y-3 left-3 z-40 hidden w-56 flex-col rounded-[24px] p-3 lg:flex" aria-label="เมนูหลัก">
      <div className="mb-3 flex items-center gap-2 px-2 pt-1"><img src="./icon.svg" alt="" className="h-9 w-9 rounded-xl" /><span className="font-round text-[15px] font-semibold tracking-wide">MY FINANCE</span></div>
      <button type="button" onClick={onAdd} className="btn-primary press mb-3 flex h-11 flex-none items-center justify-center gap-2 rounded-2xl text-sm font-semibold"><Plus size={18} />เพิ่มรายการ</button>
      <nav className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1">
        {SIDE.map((g) => (
          <div key={g.title}>
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{g.title}</p>
            {g.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={link}><Icon size={17} className="flex-none" /><span className="truncate">{label}</span></NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-3 flex-none space-y-0.5 border-t border-black/5 pt-3 dark:border-white/10">
        <NavLink to="/settings/theme" className={link}><Palette size={17} className="flex-none" /><span className="truncate">ธีมและสี</span></NavLink>
        <NavLink to="/settings" end className={link}><Settings size={17} className="flex-none" /><span className="truncate">ตั้งค่า</span></NavLink>
        <ConfirmButton onConfirm={() => signOut()} className="flex h-9 w-full items-center gap-3 rounded-xl px-3 text-left text-[13.5px] font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"><LogOut size={17} className="flex-none" />ออกจากระบบ</ConfirmButton>
        <NavLink to="/profile" className={({ isActive }) => clsx('mt-2 flex items-center gap-2.5 rounded-2xl p-2 transition-colors', isActive ? 'bg-brand-500/10' : 'hover:bg-black/5 dark:hover:bg-white/[.06]')}>
          <Avatar size={34} />
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{data.profile?.display_name || 'โปรไฟล์ของฉัน'}</span><span className="block text-[11px] text-neutral-500">ดูโปรไฟล์</span></span>
        </NavLink>
      </div>
    </aside>
  );
}

export function Layout() {
  const loc = useLocation();
  const m = useMedia();
  const { offline, reload } = useData();
  const own = pageSlot(loc.pathname);
  const bg = m.active(own) ? own : 'app_bg';
  const [quick, setQuick] = useState(false);
  return (
    <div className="relative isolate min-h-screen text-neutral-800 dark:text-neutral-100 lg:pl-60">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true"><MediaLayer slot={bg} tone="page" /></div>
      <SideNav onAdd={() => setQuick(true)} />
      <main className={clsx('mx-auto max-w-2xl px-4 pt-[max(.75rem,env(safe-area-inset-top))] min-[400px]:px-5 lg:px-8 lg:pb-12 lg:pt-6', loc.pathname === '/' || loc.pathname === '/tools' ? 'lg:max-w-[1100px]' : 'lg:max-w-3xl', 'pb-[calc(7.5rem+env(safe-area-inset-bottom))]')}>
        <PullToRefresh />
        {offline !== null && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200" role="status">
            <WifiOff size={16} className="flex-none" />
            <span className="min-w-0 flex-1">ออฟไลน์ · แสดงข้อมูลล่าสุดเมื่อ {new Date(offline).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} บันทึกใหม่ได้เมื่อกลับมาออนไลน์</span>
            <button onClick={() => void reload()} className="flex-none rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-semibold">ลองใหม่</button>
          </div>
        )}
        <div key={loc.pathname} className="animate-page">
          <Outlet />
        </div>
      </main>
      <QuickAdd open={quick} onClose={() => setQuick(false)} />
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 lg:hidden pb-[max(.6rem,env(safe-area-inset-bottom))]" aria-label="เมนูหลัก">
        <div className="glass-nav mx-auto grid max-w-md grid-cols-5 rounded-[24px] p-1.5">
          {ITEMS.map((it) => !it ? (
            <div key="add" className="grid place-items-center">
              <button type="button" onClick={() => setQuick(true)} aria-label="เพิ่มรายการ" className="btn-primary -mt-6 grid h-[58px] w-[58px] place-items-center rounded-full shadow-[0_12px_26px_-8px_rgb(var(--b-500)/.85)] ring-4 ring-[var(--bg-light)] transition active:scale-90 dark:ring-[var(--bg-dark)]"><Plus size={28} strokeWidth={2.4} /></button>
            </div>
          ) : (({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => clsx('press relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors duration-200',
                isActive ? 'text-brand-700 dark:text-brand-300' : 'text-[#7b8796] dark:text-[#b8c9dc]')}>
              {({ isActive }) => (<>
                {isActive && <span className="absolute inset-1 -z-0 rounded-2xl bg-brand-500/10 dark:bg-gradient-to-b dark:from-brand-300/[.16] dark:to-transparent" />}
                <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} className="relative" />
                <span className="relative truncate">{label}</span>
                {isActive && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand-500 shadow-[0_0_10px_3px_rgb(var(--b-400)/.65)] dark:bg-brand-300" />}
              </>)}
            </NavLink>
          ))(it))}
        </div>
      </nav>
    </div>
  );
}
