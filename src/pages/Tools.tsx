import { Link } from 'react-router-dom';
import { Columns3, FileUp, Type, TrendingUp, Clapperboard, Activity, BarChart3, Bot, CalendarDays, ChartPie, ClipboardList, Gem, HeartPulse, Palette, UserRound, History, LineChart, PiggyBank, Receipt, Route, ScanLine, Settings, ShieldCheck, Target, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { Mascot } from '../components/Mascot';

const GROUPS: { title: string; items: { to: string; label: string; icon: LucideIcon }[] }[] = [
  { title: 'เงินของฉัน', items: [
    { to: '/goals', label: 'เป้าหมายออม', icon: Target }, { to: '/wallets', label: 'บัญชีและการโอน', icon: Wallet }, { to: '/investments', label: 'การลงทุน', icon: TrendingUp }, { to: '/bills', label: 'รายการประจำ', icon: Receipt },
    { to: '/budgets', label: 'งบประมาณ', icon: Target }, { to: '/calendar', label: 'ปฏิทินการเงิน', icon: CalendarDays },
  ] },
  { title: 'วางแผน', items: [
    { to: '/forecast', label: 'คาดการณ์เงิน', icon: LineChart }, { to: '/salary', label: 'แบ่งเงินเดือน', icon: PiggyBank },
    { to: '/emergency', label: 'เงินฉุกเฉิน', icon: ShieldCheck }, { to: '/debts/plan', label: 'แผนปลดหนี้', icon: Route },
  ] },
  { title: 'วิเคราะห์', items: [
    { to: '/health', label: 'สุขภาพการเงิน', icon: HeartPulse }, { to: '/insights', label: 'พฤติกรรมการใช้เงิน', icon: Activity },
    { to: '/summary', label: 'รายงานรายเดือน', icon: ChartPie }, { to: '/reports', label: 'กราฟและส่งออก', icon: BarChart3 },
    { to: '/compare', label: 'เทียบหลายเดือน', icon: Columns3 }, { to: '/import', label: 'นำเข้า CSV', icon: FileUp },
  ] },
  { title: 'อื่น ๆ', items: [
    { to: '/assistant', label: 'ผู้ช่วย AI', icon: Bot }, { to: '/debts/scan', label: 'สแกนเอกสารหนี้', icon: ScanLine },
    { to: '/rewards', label: 'รางวัลและท้าทาย', icon: Gem }, { to: '/audit', label: 'ประวัติการแก้ไข', icon: History },
    { to: '/notifications', label: 'การแจ้งเตือน', icon: ClipboardList }, { to: '/settings/theme', label: 'ปรับแต่งธีม', icon: Palette }, { to: '/settings/character', label: 'ตัวละคร', icon: UserRound }, { to: '/settings/media', label: 'รูปและวิดีโอ', icon: Clapperboard }, { to: '/settings/display', label: 'การแสดงผล', icon: Type }, { to: '/settings', label: 'ตั้งค่า', icon: Settings },
  ] },
];

/** รวมทุกเครื่องมือไว้ที่เดียว หน้าแรกจะได้ไม่แน่น */
export function Tools() {
  return (
    <div className="space-y-5">
      <PageHeader title="เมนู" right={<Mascot mood="happy" size={44} still wallet={false} spot="menu" />} />
      <div className="space-y-5 lg:grid lg:grid-cols-2 lg:gap-x-6 lg:gap-y-6 lg:space-y-0 2xl:grid-cols-3">
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">{g.title}</h2>
          <div className="grid grid-cols-4 gap-2 lg:rounded-3xl lg:bg-white/60 lg:p-3 lg:ring-1 lg:ring-black/5 lg:dark:bg-white/[.04] lg:dark:ring-white/10">
            {g.items.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="press tool-tile flex flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-center">
                <span className="tool-icon grid h-11 w-11 place-items-center rounded-2xl"><Icon size={21} strokeWidth={1.9} /></span>
                <span className="text-[11.5px] font-medium leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      </div>
    </div>
  );
}
