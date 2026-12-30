import type { ReactNode } from 'react';
import { House, ArrowLeftRight, Wallet, LayoutGrid, Lock, Fingerprint, Delete, Plus } from 'lucide-react';
import { clsx } from '../lib/format';
import type { Prefs } from '../lib/media';
import type { Item } from '../context/MediaContext';
import { useMedia } from '../context/MediaContext';
import { MediaLayer, MediaView } from './Media';

type Pan = Record<string, unknown>;
interface P { id: string; item?: Item; prefs: Prefs; pan: Pan }

/** หน้าจอจำลองขนาดเท่าจริง (360x720) ย่อลงให้เห็นทั้งหน้า ช่องที่กำลังตั้งมีกรอบสีเหลืองพร้อมป้าย "ตรงนี้" */
export function SlotMock(p: P) {
  const { id } = p;
  const scr = id === 'lock' ? 'lock' : id === 'auth' ? 'auth'
    : /^(page_transactions|card_tx_summary)$/.test(id) ? 'tx'
    : /^(page_debts|card_debt_summary|card_debt_item)$/.test(id) || id.startsWith('debt:') ? 'debts'
    : /^(page_goals|card_goal_summary|card_goal_item|goal_cover)$/.test(id) || id.startsWith('goal:') ? 'goals'
    : id === 'profile_cover' ? 'profile' : id === 'empty' || id === 'card_empty' ? 'empty' : id === 'celebrate' ? 'celebrate'
    : id === 'page_reports' ? 'reports' : id === 'page_menu' ? 'menu' : 'home';
  return (
    <div className="mx-auto h-[396px] w-[198px] overflow-hidden rounded-[26px] border-[5px] border-neutral-800 shadow-xl dark:border-neutral-600">
      <div className="h-[720px] w-[360px] origin-top-left scale-[.55]">
        {scr === 'lock' ? <LockMock {...p} /> : scr === 'auth' ? <AuthMock {...p} /> : <AppMock scr={scr} {...p} />}
      </div>
    </div>
  );
}

const Tag = () => <span className="absolute -top-3 right-3 z-20 rounded-full bg-amber-400 px-2.5 py-1 text-[13px] font-bold text-amber-950 shadow">ตรงนี้</span>;
const hl = 'ring-[5px] ring-amber-400 ring-offset-2 ring-offset-transparent';
const Line = ({ w, cls }: { w: string; cls?: string }) => <span className={clsx('block h-3 rounded-full bg-current opacity-20', cls)} style={{ width: w }} />;

/** กล่องในหน้าจอจำลอง ถ้าเป็นช่องที่กำลังตั้ง แสดงสื่อจริงตามค่าที่ปรับอยู่ */
function Box({ on, p, className, tone = 'card', children }: { on: boolean; p: P; className?: string; tone?: 'card' | 'dark'; children?: ReactNode }) {
  return (
    <div {...(on ? p.pan : {})} className={clsx('relative', on && clsx(hl, 'isolate'), className)}>
      {on && <Tag />}
      {on && p.item && <MediaLayer slot={p.id} tone={tone} under item={p.item} prefs={p.prefs} />}
      {children}
    </div>
  );
}
function Figure({ on, p, fallback, className }: { on: boolean; p: P; fallback: ReactNode; className: string }) {
  const m = useMedia();
  if (!on) return <>{fallback}</>;
  return <span {...p.pan} className={clsx('relative block overflow-visible', hl, 'rounded-2xl', className)}><Tag />{p.item ? <span className="block h-full w-full overflow-hidden rounded-2xl"><MediaView item={p.item} prefs={p.prefs} saver={m.saver} /></span> : null}</span>;
}
const CharDot = ({ size = 70 }: { size?: number }) => <span className="block flex-none rounded-2xl bg-brand-400/20" style={{ width: size, height: size * 1.07 }} />;

function Nav({ at }: { at: number }) {
  const icons = [House, ArrowLeftRight, null, Wallet, LayoutGrid];
  return (
    <div className="glass-nav absolute inset-x-3 bottom-3 z-10 grid grid-cols-5 rounded-[24px] p-1.5">
      {icons.map((I, i) => I ? <span key={i} className={clsx('grid h-14 place-items-center rounded-2xl', i === at ? 'bg-brand-500/10 text-brand-600' : 'text-neutral-400')}><I size={22} /></span>
        : <span key={i} className="grid place-items-center"><span className="btn-primary -mt-6 grid h-[58px] w-[58px] place-items-center rounded-full"><Plus size={26} /></span></span>)}
    </div>
  );
}

function AppMock({ scr, ...p }: P & { scr: string }) {
  const { id } = p;
  const bgSlot = id === 'app_bg' || id.startsWith('page_');
  const isChar = id === 'char_front' || id === 'char_side';
  const title: Record<string, string> = { tx: 'รายรับ-รายจ่าย', debts: 'หนี้สิน', goals: 'เป้าหมายการออม', profile: 'โปรไฟล์', empty: 'รายรับ-รายจ่าย', celebrate: 'หน้าหลัก', reports: 'รายงาน', menu: 'เมนู' };
  const navAt = { home: 0, celebrate: 0, tx: 1, empty: 1, goals: 4, debts: 3, menu: 4, reports: 4, profile: 0 }[scr] ?? 0;
  return (
    <div {...(bgSlot ? p.pan : {})} className="relative isolate h-full w-full overflow-hidden bg-cream-50 text-neutral-800 dark:bg-ink-950 dark:text-white">
      {bgSlot && p.item && <MediaLayer slot={id} tone="page" under item={p.item} prefs={p.prefs} />}
      {bgSlot && <><span className={clsx('pointer-events-none absolute inset-2 z-20 rounded-[18px]', hl)} /><span className="absolute left-1/2 top-[44%] z-20 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-[13px] font-bold text-amber-950 shadow">พื้นหลังทั้งหน้า</span></>}
      <div className="space-y-3 px-4 pt-6">
        {scr === 'home' ? (<>
          <div className="flex items-center gap-2"><span className="h-10 w-10 rounded-full bg-brand-400/30" /><div className="flex-1 space-y-1.5"><Line w="40%" /><p className="font-round text-lg font-semibold text-brand-700 dark:text-brand-300">MY FINANCE</p></div></div>
          <Box on={id === 'home_hero'} p={p} tone="dark" className="balance-card p-4">
            <div className="relative z-10"><p className="text-sm text-white/75">เงินคงเหลือ</p><p className="text-4xl font-extrabold">0.00 ฿</p>
              <div className="mt-3 grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <span key={i} className="balance-chip h-12" />)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2"><span className="btn-primary h-11 rounded-2xl" /><span className="h-11 rounded-2xl bg-white/10" /></div></div>
          </Box>
          <Box on={id === 'card_home_mission'} p={p} className="neon flex items-center gap-3 p-3">
            {isChar ? <Figure on p={p} fallback={null} className="h-[76px] w-[70px] flex-none" /> : <CharDot />}
            <div className="flex-1 space-y-2"><Line w="90%" /><Line w="60%" /><span className="block h-2 rounded-full bg-amber-300/60" /></div>
          </Box>
          <Box on={id === 'card_home_other'} p={p} className="neon space-y-2 p-4"><Line w="50%" /><Line w="80%" /><Line w="65%" /></Box>
          <Box on={id === 'card_home_other'} p={p} className="neon space-y-2 p-4"><Line w="40%" /><Line w="70%" /></Box>
        </>) : null}
        {scr !== 'home' && <p className="text-2xl font-bold">{title[scr]}</p>}
        {scr === 'tx' && (<>
          <span className="block h-11 rounded-2xl bg-black/5 dark:bg-white/10" />
          <Box on={id === 'card_tx_summary'} p={p} className="neon p-4"><p className="text-center text-sm font-semibold">ธันวาคม</p><div className="mt-2 grid grid-cols-3 text-center"><p className="text-lg font-bold text-emerald-600">0</p><p className="text-lg font-bold text-orange-500">0</p><p className="text-lg font-bold">0</p></div></Box>
          {[0, 1, 2].map((i) => <div key={i} className="neon flex items-center gap-3 p-3"><span className="h-9 w-9 rounded-full bg-brand-400/20" /><div className="flex-1 space-y-1.5"><Line w="60%" /><Line w="30%" /></div></div>)}
        </>)}
        {scr === 'debts' && (<>
          <Box on={id === 'card_debt_summary'} p={p} className="neon p-4"><p className="font-semibold">ภารกิจปลดหนี้</p><div className="mt-2 flex items-center gap-3"><span className="h-16 w-16 rounded-full border-[7px] border-rose-400/70" /><p className="text-2xl font-extrabold text-rose-600">0.00</p></div></Box>
          {[0, 1].map((i) => <Box key={i} on={id === 'card_debt_item' || (id.startsWith('debt:') && i === 0)} p={p} className="neon space-y-2 p-4"><div className="flex justify-between"><Line w="50%" /><span className="rounded-full bg-rose-500/10 px-2 text-sm font-bold text-rose-600">0%</span></div><span className="block h-2.5 rounded-full bg-brand-400/40" /><div className="flex justify-between"><p className="text-lg font-bold text-brand-600">0</p><p className="text-lg font-bold">0</p></div></Box>)}
        </>)}
        {scr === 'goals' && (<>
          <Box on={id === 'card_goal_summary'} p={p} className="neon flex items-center gap-3 p-4"><CharDot size={56} /><div><p className="text-sm text-neutral-500">เงินออมสะสม</p><p className="text-2xl font-extrabold text-brand-700 dark:text-brand-300">0 ฿</p></div></Box>
          {[0, 1].map((i) => <Box key={i} on={id === 'card_goal_item' || (id.startsWith('goal:') && i === 0)} p={p} className="neon flex items-center gap-3 p-3">
            <Box on={id === 'goal_cover'} p={p} tone="dark" className="h-16 w-16 flex-none overflow-hidden rounded-2xl bg-emerald-100">{null}</Box>
            <div className="flex-1 space-y-2"><Line w="60%" /><span className="block h-2 rounded-full bg-brand-400/40" /></div></Box>)}
        </>)}
        {scr === 'profile' && (
          <div className="neon overflow-hidden p-4 text-center">
            <Box on p={p} tone="dark" className="-mx-4 -mt-4 h-36 bg-brand-900/30">{null}</Box>
            <span className="relative z-10 mx-auto -mt-12 block h-24 w-24 rounded-full border-4 border-white bg-brand-400/40" />
            <p className="mt-2 text-xl font-semibold">ชื่อของคุณ</p>
          </div>
        )}
        {scr === 'empty' && (
          <div className="flex flex-col items-center gap-2 pt-16 text-center">
            <Figure on={id === 'empty'} p={p} fallback={<CharDot size={92} />} className="h-28 w-44" />
            <Box on={id === 'card_empty'} p={p} className="mt-2 rounded-2xl bg-cream-100 px-4 py-3 dark:bg-ink-700"><p className="font-semibold">ยังไม่มีรายการ</p><p className="text-sm text-neutral-500">แตะปุ่ม + เพื่อเพิ่มรายการแรก</p></Box>
          </div>
        )}
        {(scr === 'reports' || scr === 'menu' || scr === 'celebrate') && [0, 1, 2].map((i) => <div key={i} className="neon space-y-2 p-4"><Line w="45%" /><Line w="85%" /><Line w="60%" /></div>)}
      </div>
      {scr === 'celebrate' && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/40">
          <div className="mx-6 flex flex-col items-center gap-3 rounded-[32px] bg-cream-50 px-8 py-7 text-center dark:bg-ink-850">
            <Figure on p={p} fallback={null} className="h-32 w-52" />
            <p className="text-2xl font-semibold text-brand-600">ถึงเป้าหมายแล้ว</p><p className="text-xs text-neutral-500">แตะเพื่อปิด</p>
          </div>
        </div>
      )}
      <Nav at={navAt} />
    </div>
  );
}

function LockMock(p: P) {
  return (
    <div {...p.pan} className="relative isolate h-full w-full overflow-hidden text-white" style={{ background: 'radial-gradient(120% 80% at 50% 0%, rgb(var(--b-800)) 0%, rgb(var(--b-950)) 55%, rgb(var(--i-950)) 100%)' }}>
      {p.item && <MediaLayer slot={p.id} tone="dark" under item={p.item} prefs={p.prefs} />}
      <span className={clsx('pointer-events-none absolute inset-2 z-20 rounded-[18px]', hl)} />
      <span className="absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-[13px] font-bold text-amber-950 shadow">พื้นหลังหน้า PIN</span>
      <div className="flex flex-col items-center gap-3 pt-24">
        <span className="grid h-14 w-14 place-items-center rounded-2xl border border-white/20 bg-white/10"><Lock size={24} /></span>
        <p className="text-xl font-semibold">ยินดีต้อนรับกลับ</p>
        <div className="mt-3 flex gap-4">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="h-3.5 w-3.5 rounded-full border border-white/50" />)}</div>
      </div>
      <div className="absolute inset-x-0 bottom-10 mx-auto grid w-[300px] grid-cols-3 gap-x-6 gap-y-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((k) => (
          <span key={k} className={clsx('mx-auto grid h-[74px] w-[74px] place-items-center rounded-full text-3xl font-light', /\d/.test(k) && 'border border-white/15 bg-white/[.09]')}>
            {k === 'bio' ? <Fingerprint size={30} /> : k === 'del' ? <Delete size={26} /> : k}
          </span>
        ))}
      </div>
    </div>
  );
}

function AuthMock(p: P) {
  return (
    <div {...p.pan} className="relative isolate flex h-full w-full flex-col justify-center overflow-hidden bg-ink-900 px-6 text-white">
      {p.item && <MediaLayer slot={p.id} tone="dark" under item={p.item} prefs={p.prefs} />}
      <span className={clsx('pointer-events-none absolute inset-2 z-20 rounded-[18px]', hl)} />
      <span className="absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-1 text-[13px] font-bold text-amber-950 shadow">พื้นหลังหน้าเข้าสู่ระบบ</span>
      <CharDot size={100} />
      <p className="mt-4 text-3xl font-bold">MY FINANCE</p>
      <div className="mt-6 space-y-3"><span className="block h-12 rounded-2xl bg-white/10" /><span className="block h-12 rounded-2xl bg-white/10" /><span className="btn-primary block h-12 rounded-2xl" /></div>
    </div>
  );
}
