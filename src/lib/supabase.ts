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

export const supabase = createClient(config?.url || 'https://invalid.supabase.co', config?.key || 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** ตรวจรูปแบบค่าที่กรอก และกันไม่ให้ใส่กุญแจลับ (service_role / secret) */
export function checkConfig(url: string, key: string): string | null {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(url.trim()) && !/^https:\/\/[^\s/]+\/?$/i.test(url.trim())) return 'Project URL ต้องขึ้นต้นด้วย https:// เช่น https://abcd.supabase.co';
  const k = key.trim();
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
  const res = await fetch(`${url.trim().replace(/\/$/, '')}/auth/v1/settings`, { headers: { apikey: key.trim() } });
  if (!res.ok) throw new Error(res.status === 401 ? 'key ไม่ถูกต้อง' : `เชื่อมต่อไม่ได้ (รหัส ${res.status})`);
}

export function saveConfig(url: string, key: string) {
  localStorage.setItem(STORE_KEY, JSON.stringify({ url: url.trim().replace(/\/$/, ''), key: key.trim() }));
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
