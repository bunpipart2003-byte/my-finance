import { createClient } from '@supabase/supabase-js';

const STORE_KEY = 'mf_supabase_config';
export interface SupaConfig { url: string; key: string }

function readConfig(): SupaConfig | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') as SupaConfig | null;
    if (saved?.url && saved?.key) return saved;
  } catch { /* ไม่มีค่าที่บันทึกไว้ */ }
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  return url && key && !url.includes('xxxxxxxx') ? { url, key } : null;
}

const config = readConfig();
export const supabaseConfigured = Boolean(config);
export const supabaseUrl = config?.url ?? '';

/** เวอร์ชันเว็บ (GitHub Pages) สำหรับเปิดบนคอมพิวเตอร์ */
export const WEB_URL = 'https://bunpipart2003-byte.github.io/my-finance/';
const b64url = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** ลิงก์เปิดบนคอมพิวเตอร์ พร้อมที่อยู่ฐานข้อมูลและ anon key (ไม่มีรหัสผ่าน ต้องเข้าสู่ระบบเองอีกครั้ง) */
export function computerLink(): string {
  return config ? `${WEB_URL}?cfg=${b64url(JSON.stringify({ u: config.url, k: config.key }))}` : WEB_URL;
}
/** ค่าที่มากับลิงก์ ?cfg= (ยังไม่บันทึก ให้ผู้ใช้กดยืนยันในหน้าเชื่อมต่อก่อน) */
export function linkedConfig(): SupaConfig | null {
  try {
    const raw = new URLSearchParams(location.search).get('cfg');
    if (!raw) return null;
    const j = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))))) as { u?: unknown; k?: unknown };
    return typeof j.u === 'string' && typeof j.k === 'string' ? { url: j.u, key: j.k } : null;
  } catch { return null; }
}
export function clearLinkedConfig() {
  try { if (location.search) history.replaceState(null, '', location.pathname + location.hash); } catch { /* ignore */ }
}

export const supabase = createClient(config?.url || 'https://invalid.supabase.co', config?.key || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** ลบช่องว่าง ขึ้นบรรทัด และอักขระที่มองไม่เห็นที่ติดมาตอนคัดลอก */
const clean = (v: string) => v.replace(/[\s\u200B-\u200D\u2060\uFEFF\u00A0]/g, '');

/** รับได้ทั้ง https://xxx.supabase.co, แบบมี / หรือ /rest/v1 ต่อท้าย, หรือพิมพ์ไม่มี https:// */
export function normalizeUrl(raw: string): string | null {
  let v = clean(raw).replace(/^["'<]+|["'>]+$/g, '');
  if (!v) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v;
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' || !u.hostname.includes('.')) return null;
    return u.origin;
  } catch { return null; }
}
export const normalizeKey = (raw: string) => clean(raw).replace(/^["']+|["']+$/g, '');

/** ตรวจรูปแบบค่าที่กรอก และกันไม่ให้ใส่กุญแจลับ (service_role / secret) */
export function checkConfig(url: string, key: string): string | null {
  if (!normalizeUrl(url)) return 'Project URL ไม่ถูกต้อง ให้คัดลอกที่ขึ้นต้นด้วย https:// เช่น https://abcd.supabase.co';
  const k = normalizeKey(key);
  if (!k) return 'กรุณาใส่ key';
  if (k.startsWith('sb_secret_')) return 'นี่คือกุญแจลับ ห้ามใส่ในแอป ให้ใช้ anon / publishable key แทน';
  if (k.split('.').length === 3) {
    try {
      const payload = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload.role === 'service_role') return 'นี่คือ service_role key ห้ามใส่ในแอป ให้ใช้ anon public key แทน';
    } catch { return 'รูปแบบ key ไม่ถูกต้อง'; }
  } else if (!k.startsWith('sb_publishable_')) return 'รูปแบบ key ไม่ถูกต้อง ให้คัดลอก anon public key หรือ publishable key';
  return null;
}

/** ลองเชื่อมต่อ Supabase ด้วยค่าที่กรอก */
export async function testConfig(url: string, key: string): Promise<void> {
  const base = normalizeUrl(url);
  if (!base) throw new Error('Project URL ไม่ถูกต้อง');
  let res: Response;
  try {
    res = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: normalizeKey(key) } });
  } catch {
    throw new Error('เชื่อมต่อ Supabase ไม่ได้ ตรวจอินเทอร์เน็ตและ Project URL อีกครั้ง');
  }
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'key ไม่ถูกต้อง ให้คัดลอก anon public key หรือ publishable key ใหม่' : `เชื่อมต่อไม่ได้ (รหัส ${res.status}) ตรวจ Project URL อีกครั้ง`);
}

export function saveConfig(url: string, key: string) {
  localStorage.setItem(STORE_KEY, JSON.stringify({ url: normalizeUrl(url), key: normalizeKey(key) }));
  location.reload();
}

export async function resetConfig() {
  await supabase.auth.signOut().catch(() => {});
  localStorage.removeItem(STORE_KEY);
  location.reload();
}

/** แปลง error จาก Supabase เป็นข้อความภาษาไทยที่อ่านเข้าใจ */
export function thaiError(e: unknown): string {
  const err = e as { code?: string; message?: string } | null;
  const msg = err?.message || String(e ?? '');
  if (err?.code === '23505') return 'รายการนี้ถูกบันทึกไปแล้ว';
  if (err?.code === 'P0001') return msg;
  if (err?.code === '23514') return 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบตัวเลขอีกครั้ง';
  if (err?.code === '42P01' || /relation .* does not exist|Could not find the table/i.test(msg)) return 'ยังไม่ได้สร้างฐานข้อมูล ให้รันไฟล์ schema.sql ใน Supabase ก่อน';
  if (/Invalid login credentials/i.test(msg)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
  if (/Email not confirmed/i.test(msg)) return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ (ดูในกล่องอีเมล)';
  if (/User already registered/i.test(msg)) return 'อีเมลนี้สมัครไว้แล้ว';
  if (/Password should be/i.test(msg)) return 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง';
  if (/JWT|session/i.test(msg)) return 'การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่';
  return msg || 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง';
}
