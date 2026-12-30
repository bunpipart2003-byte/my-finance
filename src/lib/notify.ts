import { Capacitor } from '@capacitor/core';
import { supabase } from './supabase';
import { budgetUsage, remindDays, savingsBalance, upcomingEvents } from './calc';
import { lineAlert } from './line';
import { fmtDate, money, monthKey, todayKey } from './format';
import type { AppData, AppNotification } from './types';
import { sget, sset } from './security';
import { smartInsights } from './insights';

// ---------- ตั้งค่าแจ้งเตือนบนมือถือ (เก็บในเครื่อง) ----------
export const NOTIFY_HOURS = [7, 8, 12, 18, 20];
export async function getNotifyPrefs(): Promise<{ on: boolean; hour: number }> {
  const on = (await sget('notify_on')) !== '0';
  const h = Number(await sget('notify_hour'));
  return { on, hour: NOTIFY_HOURS.includes(h) ? h : 8 };
}
export async function setNotifyPrefs(p: { on: boolean; hour: number }) {
  await sset('notify_on', p.on ? '1' : '0');
  await sset('notify_hour', String(p.hour));
}

/** ส่งแจ้งเตือนทดลองใน 5 วินาที เพื่อเช็กว่ามือถืออนุญาตแล้ว */
export async function testNotification(): Promise<'ok' | 'denied' | 'web'> {
  if (!Capacitor.isNativePlatform()) return 'web';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted' && (await LocalNotifications.requestPermissions()).display !== 'granted') return 'denied';
  await LocalNotifications.schedule({ notifications: [{ id: 999, title: 'MY FINANCE', body: 'แจ้งเตือนทำงานแล้ว แอปจะเตือนก่อนวันจ่ายหนี้และบิล', schedule: { at: new Date(Date.now() + 5000) } }] });
  return 'ok';
}

interface Pending { kind: AppNotification['kind']; ref_id: string | null; due_date: string; title: string; body: string; notifyOn: string }

/** หาเรื่องที่ควรแจ้งเตือน: ใกล้วันชำระหนี้ จ่ายบิล เงินเดือนเข้า และงบใกล้หมด */
export function computeAlerts(d: AppData, today = new Date()): Pending[] {
  const out: Pending[] = [];
  for (const e of upcomingEvents(d, 31, today)) {
    const days = remindDays(e, d);
    const notifyDate = new Date(today);
    notifyDate.setDate(today.getDate() + Math.max(0, e.inDays - days));
    const when = e.inDays === 0 ? 'วันนี้' : e.inDays === 1 ? 'พรุ่งนี้' : `อีก ${e.inDays} วัน (${fmtDate(e.date, { day: 'numeric', month: 'short' })})`;
    out.push({
      kind: e.kind, ref_id: e.refId, due_date: e.date,
      title: e.kind === 'salary' ? `เงินเดือนเข้า${when}` : `${e.title} ${when}`,
      body: e.amount ? `ยอดประมาณ ${money(e.amount)} บาท` : '',
      notifyOn: `${notifyDate.getFullYear()}-${String(notifyDate.getMonth() + 1).padStart(2, '0')}-${String(notifyDate.getDate()).padStart(2, '0')}`,
    });
  }
  const m = monthKey(today);
  for (const u of budgetUsage(m, d.budgets, d.transactions)) {
    if (u.state === 'ok') continue;
    const name = u.budget.expense_category_id ? d.expenseCategories.find((c) => c.id === u.budget.expense_category_id)?.name ?? 'หมวดหมู่' : 'งบรวม';
    out.push({
      kind: 'budget', ref_id: u.budget.id, due_date: m + '-01',
      title: u.state === 'over' ? `${name} ใช้เกินงบแล้ว` : `${name} ใช้ไป ${Math.round(u.pct)}% ของงบ`,
      body: `ใช้ไป ${money(u.spent)} จากงบ ${money(u.budget.amount)} บาท`, notifyOn: todayKey(),
    });
  }
  return out;
}

/** เป้าหมายออมที่ใกล้วันครบกำหนด (14 วัน) แต่ยังไม่ถึงยอด: แจ้งบนมือถือและ LINE เท่านั้น ไม่บันทึกลงฐานข้อมูล */
export function goalAlerts(d: AppData, today = new Date()): Pending[] {
  const out: Pending[] = [];
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  for (const g of d.savingsGoals) {
    if (!g.target_date) continue;
    const left = Number(g.target_amount) - savingsBalance(g.id, d.savingsTx);
    if (left <= 0) continue;
    const days = Math.round((new Date(g.target_date + 'T00:00:00').getTime() - t0) / 86400000);
    if (days < 0 || days > 14) continue;
    out.push({ kind: 'insight', ref_id: g.id, due_date: g.target_date, title: `เป้าหมาย ${g.name} เหลืออีก ${days} วัน`, body: `ยังขาดอีก ${money(left)} บาท (ประมาณวันละ ${money(left / Math.max(1, days))} บาท)`, notifyOn: todayKey() });
  }
  return out;
}

/** บันทึกการแจ้งเตือนลงฐานข้อมูล (ไม่สร้างซ้ำ) และตั้งแจ้งเตือนบนมือถือ */
export async function syncNotifications(d: AppData): Promise<AppNotification[]> {
  const alerts = computeAlerts(d);
  const due = alerts.filter((a) => a.notifyOn <= todayKey());
  if (due.length) {
    const { error } = await supabase.from('notifications').upsert(
      due.map(({ notifyOn: _n, ...a }) => a),
      { onConflict: 'user_id,kind,ref_id,due_date', ignoreDuplicates: true },
    );
    if (error) console.warn('notifications', error.message);
  }
  // แจ้งเตือนอัจฉริยะ: แยกบันทึก ถ้าฐานข้อมูลยังไม่ได้รัน migration_004 จะไม่กระทบแจ้งเตือนอื่น
  const insights = smartInsights(d);
  if (insights.length) {
    const { error } = await supabase.from('notifications').upsert(insights.map((x) => ({ kind: 'insight', ...x })), { onConflict: 'user_id,kind,ref_id,due_date', ignoreDuplicates: true });
    if (error) console.warn('insights', error.message);
  }
  const goals = goalAlerts(d);
  // ส่งเข้า LINE (ถ้าเปิดไว้): เรื่องที่ถึงวันแจ้งแล้ว ไม่ส่งซ้ำในวันเดียวกัน
  for (const x of due) {
    const k = x.kind === 'bill_due' ? 'bill' : x.kind === 'debt_due' ? 'debt' : x.kind === 'budget' ? 'budget' : null;
    if (k) void lineAlert(k, `${x.kind}:${x.ref_id}:${x.due_date}`, `MY FINANCE\n${x.title}${x.body ? `\n${x.body}` : ''}`);
  }
  for (const g of goals) void lineAlert('goal', `${g.ref_id}:${g.due_date}`, `MY FINANCE\n${g.title}\n${g.body}`);
  if (Capacitor.isNativePlatform()) await scheduleNative(alerts, [...due.filter((a) => a.kind === 'budget'), ...goals, ...insights.map((x) => ({ ...x, kind: 'insight' as const, notifyOn: todayKey() }))]).catch((e) => console.warn(e));
  const { data } = await supabase.from('notifications').select('*').order('due_date', { ascending: false }).limit(200);
  return (data ?? []) as AppNotification[];
}

async function scheduleNative(alerts: Pending[], once: Pending[] = []) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const prefs = await getNotifyPrefs();
  if (!prefs.on) {
    const p = await LocalNotifications.getPending();
    if (p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map((n) => ({ id: n.id })) });
    return;
  }
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted' && (await LocalNotifications.requestPermissions()).display !== 'granted') return;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const now = Date.now();
  const list = alerts
    .filter((a) => a.kind !== 'budget')
    .map((a, i) => {
      const [y, mo, da] = a.notifyOn.split('-').map(Number);
      const at = new Date(y, mo - 1, da, prefs.hour, 0, 0);
      return { id: 1000 + i, title: a.title, body: a.body || 'MY FINANCE', schedule: { at: at.getTime() > now ? at : new Date(now + 5000) } };
    });
  // งบเกินและแจ้งเตือนอัจฉริยะ: เด้งบนมือถือครั้งเดียวต่อเรื่อง ไม่เด้งซ้ำทุกครั้งที่เปิดแอป
  let sent: string[] = [];
  try { sent = JSON.parse((await sget('pushed_once')) || '[]'); } catch { sent = []; }
  const fresh = once.filter((a) => !sent.includes(`${a.kind}:${a.ref_id}:${a.due_date}`));
  fresh.forEach((a, i) => list.push({ id: 2000 + i, title: a.title, body: a.body || 'MY FINANCE', schedule: { at: new Date(now + 5000 + i * 1000) } }));
  if (list.length) await LocalNotifications.schedule({ notifications: list.slice(0, 60) });
  if (fresh.length) await sset('pushed_once', JSON.stringify([...sent, ...fresh.map((a) => `${a.kind}:${a.ref_id}:${a.due_date}`)].slice(-300)));
}
