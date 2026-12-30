/**
 * ระบบเกม: XP / เลเวล / สตรีก / ภารกิจ / เหรียญรางวัล
 * คำนวณจากข้อมูลจริงแบบอ่านอย่างเดียว และบันทึกเฉพาะแต้มที่รับแล้วในตาราง game_events
 * ไม่มีส่วนไหนสร้างหรือแก้รายการเงิน ยอดเงินจริงจึงไม่เปลี่ยน
 */
import type { AppData, GameEvent } from './types';
import { debtStats, savingsBalance, totals, txMonthKey } from './calc';
import { monthKey, pad, toDateKey } from './format';

// ---------- เลเวล ----------
/** XP ที่ต้องมีเพื่อเริ่มเลเวล L (เลเวล 1 = 0 XP, 2 = 100, 3 = 250, 4 = 450, ...) */
export const xpForLevel = (L: number) => 50 * (L - 1) * (L + 2);
export function levelInfo(xp: number) {
  let L = 1;
  while (xpForLevel(L + 1) <= xp) L++;
  const base = xpForLevel(L), next = xpForLevel(L + 1);
  return { level: L, xp, into: xp - base, need: next - base, pct: ((xp - base) / (next - base)) * 100, title: levelTitle(L) };
}
export function levelTitle(L: number) {
  if (L >= 20) return 'ตำนานการเงิน';
  if (L >= 15) return 'ปรมาจารย์';
  if (L >= 10) return 'นักวางแผนตัวจริง';
  if (L >= 6) return 'นักออมมือโปร';
  if (L >= 3) return 'นักจดฝึกหัด';
  return 'มือใหม่';
}
export const totalXp = (ev: GameEvent[]) => ev.reduce((a, e) => a + (Number(e.xp) || 0), 0);

// ---------- วันที่ ----------
const dayKeyOf = (iso: string) => toDateKey(new Date(iso));
/** วันจันทร์ของสัปดาห์ เป็นรหัสสัปดาห์ เช่น W2026-12-28 */
export function weekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return `W${m.getFullYear()}-${pad(m.getMonth() + 1)}-${pad(m.getDate())}`;
}
function weekStart(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

/** วันที่มีการจดอะไรก็ได้ (รายรับรายจ่าย ชำระหนี้ หรือเงินออม) */
export function activeDays(d: AppData): Set<string> {
  const s = new Set<string>();
  d.transactions.forEach((t) => s.add(dayKeyOf(t.occurred_at)));
  d.debtPayments.forEach((p) => s.add(dayKeyOf(p.paid_at)));
  d.savingsTx.forEach((t) => s.add(dayKeyOf(t.occurred_at)));
  return s;
}

/** สตรีก: จำนวนวันติดกันที่จด นับถึงวันนี้ (ถ้าวันนี้ยังไม่จด นับถึงเมื่อวาน) */
export function streakInfo(d: AppData, today = new Date()) {
  const days = activeDays(d);
  const k = (off: number) => toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - off));
  const doneToday = days.has(k(0));
  let n = 0;
  for (let off = doneToday ? 0 : 1; days.has(k(off)); off++) n++;
  // สตรีกยาวที่สุด
  const sorted = [...days].sort();
  let best = 0, run = 0, prev = '';
  for (const day of sorted) {
    const p = new Date(day + 'T00:00'); p.setDate(p.getDate() - 1);
    run = prev === toDateKey(p) ? run + 1 : 1;
    best = Math.max(best, run); prev = day;
  }
  const week = Array.from({ length: 7 }, (_, i) => ({ key: k(6 - i), done: days.has(k(6 - i)) }));
  return { current: n, best, doneToday, week };
}

// ---------- ภารกิจ ----------
export interface Mission {
  code: string;
  scope: 'daily' | 'weekly';
  title: string;
  hint: string;
  xp: number;
  progress: number;
  goal: number;
}

export function missions(d: AppData, today = new Date()): Mission[] {
  const t0 = toDateKey(today);
  const ws = weekStart(today).getTime();
  const inWeek = (iso: string) => new Date(iso).getTime() >= ws;
  const todayTx = d.transactions.filter((t) => dayKeyOf(t.occurred_at) === t0);
  const weekTx = d.transactions.filter((t) => inWeek(t.occurred_at));
  const weekDays = new Set(weekTx.map((t) => dayKeyOf(t.occurred_at))).size;
  const weekSave = d.savingsTx.filter((t) => t.type === 'deposit' && inWeek(t.occurred_at)).length;
  const weekPay = d.debtPayments.filter((p) => inWeek(p.paid_at)).length;
  const m = monthKey(today);
  const monthT = totals(d.transactions.filter((t) => txMonthKey(t.occurred_at) === m));
  return [
    { code: 'log_today', scope: 'daily', title: 'จดรายการวันนี้', hint: 'บันทึกรายรับหรือรายจ่ายอย่างน้อย 1 รายการ', xp: 10, progress: Math.min(1, todayTx.length), goal: 1 },
    { code: 'log_three', scope: 'daily', title: 'จดครบ 3 รายการ', hint: 'บันทึกรายการวันนี้ให้ครบ 3 รายการ', xp: 15, progress: Math.min(3, todayTx.length), goal: 3 },
    { code: 'save_today', scope: 'daily', title: 'ออมเงินวันนี้', hint: 'ฝากเงินเข้าเป้าหมายการออมอย่างน้อย 1 ครั้งวันนี้', xp: 10, progress: Math.min(1, d.savingsTx.filter((x) => x.type === 'deposit' && dayKeyOf(x.occurred_at) === t0).length), goal: 1 },
    { code: 'note_today', scope: 'daily', title: 'จดพร้อมหมายเหตุ', hint: 'ใส่หมายเหตุให้รายการของวันนี้อย่างน้อย 1 รายการ', xp: 5, progress: Math.min(1, todayTx.filter((t) => (t.note ?? '').trim()).length), goal: 1 },
    { code: 'week_5days', scope: 'weekly', title: 'จด 5 วันในสัปดาห์', hint: 'มีรายการอย่างน้อย 5 วันในสัปดาห์นี้', xp: 50, progress: Math.min(5, weekDays), goal: 5 },
    { code: 'week_save', scope: 'weekly', title: 'ออมเงินสัปดาห์นี้', hint: 'ฝากเงินเข้าเป้าหมายการออมอย่างน้อย 1 ครั้ง', xp: 40, progress: Math.min(1, weekSave), goal: 1 },
    { code: 'week_pay', scope: 'weekly', title: 'จ่ายหนี้สัปดาห์นี้', hint: 'บันทึกการชำระหนี้อย่างน้อย 1 ครั้ง', xp: 40, progress: Math.min(1, weekPay), goal: 1 },
    { code: 'week_positive', scope: 'weekly', title: 'เดือนนี้รายรับมากกว่ารายจ่าย', hint: 'รักษายอดรายรับเดือนนี้ให้มากกว่ารายจ่าย', xp: 30, progress: monthT.income > 0 && monthT.net > 0 ? 1 : 0, goal: 1 },
  ];
}
export const missionPeriod = (m: Mission, today = new Date()) => (m.scope === 'daily' ? toDateKey(today) : weekKey(today));

// ---------- เหรียญรางวัล ----------
export interface Badge {
  code: string;
  title: string;
  desc: string;
  icon: string; // ชื่อไอคอน lucide
  color: 'green' | 'purple' | 'cyan' | 'pink' | 'yellow';
  xp: number;
  test: (d: AppData, s: ReturnType<typeof streakInfo>) => boolean;
}

export const BADGES: Badge[] = [
  { code: 'first_tx', title: 'ก้าวแรก', desc: 'บันทึกรายการแรก', icon: 'Footprints', color: 'green', xp: 20, test: (d) => d.transactions.length >= 1 },
  { code: 'tx_50', title: 'นักจดตัวยง', desc: 'บันทึกครบ 50 รายการ', icon: 'NotebookPen', color: 'cyan', xp: 60, test: (d) => d.transactions.length >= 50 },
  { code: 'tx_200', title: 'สมุดบัญชีมีชีวิต', desc: 'บันทึกครบ 200 รายการ', icon: 'BookOpenCheck', color: 'purple', xp: 150, test: (d) => d.transactions.length >= 200 },
  { code: 'streak_3', title: 'ติดไฟ', desc: 'จดติดกัน 3 วัน', icon: 'Flame', color: 'yellow', xp: 30, test: (_d, s) => s.best >= 3 },
  { code: 'streak_7', title: 'สัปดาห์ไม่พลาด', desc: 'จดติดกัน 7 วัน', icon: 'Flame', color: 'pink', xp: 80, test: (_d, s) => s.best >= 7 },
  { code: 'streak_30', title: 'วินัยเหล็ก', desc: 'จดติดกัน 30 วัน', icon: 'Crown', color: 'purple', xp: 300, test: (_d, s) => s.best >= 30 },
  { code: 'first_goal', title: 'มีเป้าหมาย', desc: 'สร้างเป้าหมายการออมแรก', icon: 'Target', color: 'cyan', xp: 20, test: (d) => d.savingsGoals.length >= 1 },
  { code: 'first_save', title: 'กระปุกใบแรก', desc: 'ออมเงินครั้งแรก', icon: 'PiggyBank', color: 'green', xp: 30, test: (d) => d.savingsTx.some((t) => t.type === 'deposit') },
  { code: 'goal_done', title: 'ถึงเป้าแล้ว', desc: 'ออมครบเป้าหมาย 1 เป้า', icon: 'Trophy', color: 'yellow', xp: 150, test: (d) => d.savingsGoals.some((g) => savingsBalance(g.id, d.savingsTx) >= Number(g.target_amount)) },
  { code: 'first_pay', title: 'เริ่มปลดหนี้', desc: 'บันทึกการชำระหนี้ครั้งแรก', icon: 'HandCoins', color: 'pink', xp: 30, test: (d) => d.debtPayments.length >= 1 },
  { code: 'debt_closed', title: 'ปิดหนี้ได้', desc: 'ปิดหนี้ครบ 1 ก้อน', icon: 'BadgeCheck', color: 'green', xp: 200, test: (d) => d.debts.some((x) => debtStats(x, d.debtPayments).remaining <= 0) },
  { code: 'debt_free', title: 'อิสระจากหนี้', desc: 'ปิดหนี้ครบทุกก้อน', icon: 'Sparkles', color: 'yellow', xp: 500, test: (d) => d.debts.length > 0 && d.debts.every((x) => debtStats(x, d.debtPayments).remaining <= 0) },
  { code: 'budget_set', title: 'นักวางงบ', desc: 'ตั้งงบประมาณครั้งแรก', icon: 'Gauge', color: 'cyan', xp: 20, test: (d) => d.budgets.length >= 1 },
  { code: 'level_5', title: 'เลเวล 5', desc: 'สะสม XP ถึงเลเวล 5', icon: 'Star', color: 'purple', xp: 0, test: (d) => levelInfo(totalXp(d.gameEvents)).level >= 5 },
];

export function badgeState(d: AppData) {
  const s = streakInfo(d);
  const got = new Map(d.gameEvents.filter((e) => e.kind === 'badge').map((e) => [e.code, e]));
  return BADGES.map((b) => ({ badge: b, unlocked: got.get(b.code) ?? null, earned: b.test(d, s) }));
}

/** เหรียญที่ทำสำเร็จแล้วแต่ยังไม่ได้บันทึก (ใช้ปลดล็อกอัตโนมัติ) */
export const pendingBadges = (d: AppData) => badgeState(d).filter((x) => x.earned && !x.unlocked).map((x) => x.badge);

export const missionClaimed = (d: AppData, m: Mission, today = new Date()) =>
  d.gameEvents.some((e) => e.kind === 'mission' && e.code === m.code && e.period === missionPeriod(m, today));
