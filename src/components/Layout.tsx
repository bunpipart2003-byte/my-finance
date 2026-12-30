import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PullToRefresh } from './PullToRefresh';
import { ArrowLeftRight, House, LayoutGrid, Plus, Target, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TxForm } from './forms/TxForm';
import { useData } from '../context/DataContext';
import { WifiOff } from 'lucide-react';
import { clsx } from '../lib/format';
import { pageSlot } from '../lib/media';
import { useMedia } from '../context/MediaContext';
import { MediaLayer } from './Media';

const ITEMS = [
  { to: '/', label: 'หน้าหลัก', icon: House, end: true },
  { to: '/transactions', label: 'รายการ', icon: ArrowLeftRight },
  { to: '/goals', label: 'เป้าหมาย', icon: Target },
  { to: '/debts', label: 'หนี้สิน', icon: Wallet },
  { to: '/tools', label: 'เมนู', icon: LayoutGrid },
];

export function Layout() {
  const loc = useLocation();
  const m = useMedia();
  const { offline, reload } = useData();
  const own = pageSlot(loc.pathname);
  const bg = m.active(own) ? own : 'app_bg';
  // ปุ่มเพิ่มรายการลอย (หน้าหลัก): ซ่อนตอนเลื่อนลง โผล่ตอนเลื่อนขึ้น หน้ามีที่ว่างด้านล่างพอ ไม่บังเนื้อหา
  const home = loc.pathname === '/';
  const [fab, setFab] = useState(false), [fabOn, setFabOn] = useState(true);
  const lastY = useRef(0);
  useEffect(() => {
    if (!home) return;
    setFabOn(true); lastY.current = window.scrollY;
    const on = () => { const y = window.scrollY; if (Math.abs(y - lastY.current) < 8) return; setFabOn(y < lastY.current || y < 40); lastY.current = y; };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [home]);
  return (
    <div className="relative isolate min-h-screen text-neutral-800 dark:text-neutral-100">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true"><MediaLayer slot={bg} tone="page" /></div>
      <main className={clsx('mx-auto max-w-2xl px-4 pt-[max(.75rem,env(safe-area-inset-top))] min-[400px]:px-5', home ? 'pb-[calc(11rem+env(safe-area-inset-bottom))]' : 'pb-[calc(7rem+env(safe-area-inset-bottom))]')}>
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
      {home && (
        <button type="button" onClick={() => setFab(true)} aria-label="เพิ่มรายการ" aria-hidden={!fabOn} tabIndex={fabOn ? 0 : -1}
          className={clsx('btn-primary fixed right-5 z-30 grid h-14 w-14 place-items-center rounded-full shadow-[0_14px_30px_-10px_rgb(var(--b-500)/.8)] transition-all duration-300 active:scale-90', fabOn ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-24 opacity-0')}
          style={{ bottom: 'calc(5.9rem + env(safe-area-inset-bottom))' }}><Plus size={26} /></button>
      )}
      <TxForm open={fab} onClose={() => setFab(false)} />
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.6rem,env(safe-area-inset-bottom))]" aria-label="เมนูหลัก">
        <div className="glass-nav mx-auto grid max-w-md grid-cols-5 rounded-[24px] p-1.5">
          {ITEMS.map(({ to, label, icon: Icon, end }) => (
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
          ))}
        </div>
      </nav>
    </div>
  );
}
