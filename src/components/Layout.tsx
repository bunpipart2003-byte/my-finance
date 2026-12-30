import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { PullToRefresh } from './PullToRefresh';
import { ArrowLeftRight, BarChart3, Columns3, FileUp, CalendarDays, House, LayoutGrid, LineChart, LogOut, Palette, PiggyBank, Plus, Settings, Target, TrendingUp, Wallet, WalletCards } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ui';
import { useUi } from '../context/UiContext';
import { Eye, EyeOff, Keyboard } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { closeTopSheet, anySheetOpen, Sheet } from './ui';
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
    { to: '/compare', label: 'เทียบหลายเดือน', icon: Columns3 },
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
    { to: '/import', label: 'นำเข้า CSV', icon: FileUp },
    { to: '/tools', label: 'เมนูทั้งหมด', icon: LayoutGrid },
  ] },
];

function SideNav({ onAdd, onKeys }: { onAdd: () => void; onKeys: () => void }) {
  const { data, saveProfile } = useData();
  const hide = !!data.profile?.hide_amounts;
  const { signOut } = useAuth();
  const icon = 'grid h-9 place-items-center rounded-xl text-neutral-600 transition-colors hover:bg-black/5 dark:text-[#b8c9dc] dark:hover:bg-white/[.06]';
  const link = ({ isActive }: { isActive: boolean }) => clsx('flex h-[34px] items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors', isActive ? 'bg-brand-500/10 text-brand-700 dark:bg-brand-300/[.14] dark:text-brand-200' : 'text-neutral-600 hover:bg-black/5 dark:text-[#b8c9dc] dark:hover:bg-white/[.06]');
  return (
    <aside className="glass-nav fixed inset-y-3 left-3 z-40 hidden w-56 flex-col rounded-[24px] p-3 lg:flex" aria-label="เมนูหลัก">
      <div className="mb-3 flex items-center gap-2 px-2 pt-1"><img src="./icon.svg" alt="" className="h-9 w-9 rounded-xl" /><span className="font-round text-[15px] font-semibold tracking-wide">MY FINANCE</span></div>
      <button type="button" onClick={onAdd} className="btn-primary press mb-3 flex h-11 flex-none items-center justify-center gap-2 rounded-2xl text-sm font-semibold"><Plus size={18} />เพิ่มรายการ</button>
      <nav className="-mx-1 min-h-0 flex-1 space-y-2.5 overflow-y-auto px-1">
        {SIDE.map((g) => (
          <div key={g.title}>
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{g.title}</p>
            {g.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={link}><Icon size={17} className="flex-none" /><span className="truncate">{label}</span></NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-2 flex-none border-t border-black/5 pt-2 dark:border-white/10">
        <div className="grid grid-cols-4 gap-1">
          {[
            { label: hide ? 'แสดงยอดเงิน' : 'ซ่อนยอด (แชร์จอ)', icon: hide ? EyeOff : Eye, on: () => void saveProfile({ hide_amounts: !hide }).catch(() => {}), active: hide },
            { label: 'คีย์ลัด (กด ?)', icon: Keyboard, on: onKeys },
          ].map((b) => <button key={b.label} type="button" onClick={b.on} title={b.label} aria-label={b.label} className={clsx(icon, b.active && 'bg-brand-500/15 text-brand-600 dark:text-brand-300')}><b.icon size={17} /></button>)}
          <NavLink to="/settings/theme" title="ธีมและสี" aria-label="ธีมและสี" className={({ isActive }) => clsx(icon, isActive && 'bg-brand-500/15 text-brand-600 dark:text-brand-300')}><Palette size={17} /></NavLink>
          <NavLink to="/settings" end title="ตั้งค่า" aria-label="ตั้งค่า" className={({ isActive }) => clsx(icon, isActive && 'bg-brand-500/15 text-brand-600 dark:text-brand-300')}><Settings size={17} /></NavLink>
        </div>
        <div className="mt-2 flex items-center gap-1">
          <NavLink to="/profile" className={({ isActive }) => clsx('flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl p-1.5 transition-colors', isActive ? 'bg-brand-500/10' : 'hover:bg-black/5 dark:hover:bg-white/[.06]')}>
            <Avatar size={32} />
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{data.profile?.display_name || 'โปรไฟล์ของฉัน'}</span><span className="block text-[11px] text-neutral-500">ดูโปรไฟล์</span></span>
          </NavLink>
          <ConfirmButton question="ออกจากระบบ" onConfirm={() => signOut()} className="!h-9 !w-9 flex-none !rounded-xl !bg-transparent !p-0 !text-rose-500 !shadow-none hover:!bg-rose-500/10"><LogOut size={17} aria-label="ออกจากระบบ" /></ConfirmButton>
        </div>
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
  const [keys, setKeys] = useState(false);
  const nav = useNavigate();
  const { data: d0, saveProfile } = useData();
  const { toast } = useUi();
  // คีย์ลัดสำหรับคีย์บอร์ด (ใช้บนคอม) ไม่ทำงานตอนพิมพ์ในช่องกรอก
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (closeTopSheet()) e.preventDefault(); return; }
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))) return;
      if (anySheetOpen() || document.querySelector('[role="alertdialog"],[data-confirm-open]')) return;
      const k = e.key.toLowerCase();
      if (k === 'n' || k === 'ื') { e.preventDefault(); setQuick(true); }
      else if (k === '/') { e.preventDefault(); nav('/transactions'); setTimeout(() => document.getElementById('tx-search')?.focus(), 120); }
      else if (k === 'h' || k === '้') { e.preventDefault(); const v = !d0.profile?.hide_amounts; void saveProfile({ hide_amounts: v }).then(() => toast(v ? 'ซ่อนยอดเงินแล้ว' : 'แสดงยอดเงินแล้ว', 'info')).catch(() => {}); }
      else if (e.key === '?') { e.preventDefault(); setKeys(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav, d0.profile?.hide_amounts, saveProfile, toast]);
  return (
    <div className="relative isolate min-h-screen text-neutral-800 dark:text-neutral-100 lg:pl-60">
      <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true"><MediaLayer slot={bg} tone="page" /></div>
      <SideNav onAdd={() => setQuick(true)} onKeys={() => setKeys(true)} />
      <KeysHelp open={keys} onClose={() => setKeys(false)} />
      <main className={clsx('mx-auto max-w-2xl px-4 pt-[max(.75rem,env(safe-area-inset-top))] min-[400px]:px-5 lg:px-8 lg:pb-12 lg:pt-6', ['/', '/tools', '/transactions', '/compare', '/calendar', '/import'].includes(loc.pathname) ? 'lg:max-w-[1100px]' : 'lg:max-w-3xl', 'pb-[calc(7.5rem+env(safe-area-inset-bottom))]')}>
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

/** รายการคีย์ลัด */
function KeysHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: [string, string][] = [['N', 'เพิ่มรายการ'], ['/', 'ค้นหารายการ'], ['H', 'ซ่อนหรือแสดงยอดเงิน (ตอนแชร์จอ)'], ['Esc', 'ปิดหน้าต่าง'], ['?', 'ดูคีย์ลัดทั้งหมด']];
  return (
    <Sheet open={open} onClose={onClose} title="คีย์ลัด">
      <ul className="space-y-2 text-sm">{rows.map(([k, t]) => <li key={k} className="flex items-center justify-between gap-3 rounded-2xl bg-black/[.03] px-3 py-2.5 dark:bg-white/[.05]"><span>{t}</span><kbd className="min-w-9 rounded-lg bg-white px-2 py-1 text-center text-xs font-semibold shadow-sm ring-1 ring-black/10 dark:bg-ink-700 dark:ring-white/10">{k}</kbd></li>)}</ul>
      <p className="mt-3 text-xs text-neutral-500">ใช้ได้เมื่อไม่ได้พิมพ์อยู่ในช่องกรอก ถ้าแป้นพิมพ์เป็นภาษาไทยก็ใช้ได้</p>
    </Sheet>
  );
}
