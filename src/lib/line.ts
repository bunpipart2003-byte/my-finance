import { supabase } from './supabase';

/** แจ้งเตือนเข้า LINE: ส่งผ่าน Edge Function line-push (token อยู่ใน Secret ของ Supabase ไม่อยู่ในแอป) */
export type LineKind = 'tx' | 'bill' | 'debt' | 'budget' | 'goal';
export interface LinePrefs { on: boolean; kinds: Record<LineKind, boolean> }
const K = 'mf_line';
export function getLinePrefs(): LinePrefs {
  const d: LinePrefs = { on: false, kinds: { tx: false, bill: true, debt: true, budget: true, goal: true } };
  try { const o = JSON.parse(localStorage.getItem(K) || '{}'); return { on: o.on === true, kinds: { ...d.kinds, ...(o.kinds ?? {}) } }; } catch { return d; }
}
export function saveLinePrefs(p: LinePrefs) { try { localStorage.setItem(K, JSON.stringify(p)); } catch { /* ignore */ } }

const ERR: Record<string, string> = {
  not_configured: 'ยังไม่ได้ตั้งค่า LINE ใน Supabase (ดูวิธีตั้งในหน้านี้)', not_owner: 'อีเมลที่ล็อกอินไม่ตรงกับ LINE_OWNER_EMAIL ที่ตั้งไว้', auth: 'กรุณาเข้าสู่ระบบใหม่',
  quota: 'ส่งเกินโควตาฟรีของ LINE เดือนนี้แล้ว', bad_token: 'Channel access token ไม่ถูกต้อง', line_error: 'LINE ไม่รับข้อความ ลองตรวจ token และ user ID',
};
export async function sendLine(text: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('line-push', { body: { text } });
  if (error) {
    let code = '';
    try { code = (await (error as { context?: Response }).context?.json())?.error ?? ''; } catch { /* ignore */ }
    throw new Error(ERR[code] ?? (/not found|404/i.test(error.message) ? 'ยังไม่ได้ติดตั้งฟังก์ชัน line-push ใน Supabase' : 'ส่งเข้า LINE ไม่สำเร็จ'));
  }
  if (!(data as { ok?: boolean })?.ok) throw new Error('ส่งเข้า LINE ไม่สำเร็จ');
}
/** ส่งเมื่อเปิดใช้และเปิดประเภทนี้ไว้ ไม่ส่งซ้ำเรื่องเดิมในวันเดียวกัน ไม่แสดงข้อผิดพลาด (เป็นงานเบื้องหลัง) */
export async function lineAlert(kind: LineKind, key: string, text: string): Promise<void> {
  const p = getLinePrefs();
  if (!p.on || !p.kinds[kind]) return;
  const day = new Date().toISOString().slice(0, 10);
  const sentKey = 'mf_line_sent';
  let sent: Record<string, string> = {};
  try { sent = JSON.parse(localStorage.getItem(sentKey) || '{}'); } catch { sent = {}; }
  if (sent[`${kind}:${key}`] === day) return;
  try {
    await sendLine(text);
    sent[`${kind}:${key}`] = day;
    const keep = Object.fromEntries(Object.entries(sent).filter(([, v]) => v === day));
    localStorage.setItem(sentKey, JSON.stringify(keep));
  } catch { /* ไม่รบกวนผู้ใช้ */ }
}
