// MY FINANCE: ส่งแจ้งเตือนเข้า LINE ของเจ้าของบัญชี (Supabase Edge Function ชื่อ line-push)
// ใช้ LINE Messaging API ผ่าน LINE Official Account ของผู้ใช้เอง (แพ็กเกจฟรีส่ง push ได้จำกัดต่อเดือน)
// Token ไม่อยู่ในแอปและไม่อยู่ในโค้ด เก็บเป็น Secret ของ Supabase เท่านั้น:
//   LINE_CHANNEL_ACCESS_TOKEN  = Channel access token (long-lived) จาก LINE Developers Console
//   LINE_TO_USER_ID            = Your user ID (ขึ้นต้นด้วย U) จากหน้า Basic settings ของ channel เดียวกัน
//   LINE_OWNER_EMAIL           = อีเมลที่ใช้ล็อกอินแอปนี้ (กันคนอื่นที่สมัครใช้ฐานข้อมูลเดียวกันส่งเข้า LINE ของคุณ)
// ส่งได้เฉพาะไปที่ LINE_TO_USER_ID เท่านั้น ข้อความยาวไม่เกิน 1000 ตัวอักษร
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const token = Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN'), to = Deno.env.get('LINE_TO_USER_ID'), owner = (Deno.env.get('LINE_OWNER_EMAIL') ?? '').trim().toLowerCase();
  if (!token || !to || !owner) return json({ error: 'not_configured' }, 503);
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '', { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: 'auth' }, 401);
  if ((u.user.email ?? '').toLowerCase() !== owner) return json({ error: 'not_owner' }, 403);
  let body: { text?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const text = String(body.text ?? '').trim().slice(0, 1000);
  if (!text) return json({ error: 'no_text' }, 400);
  const r = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ to, messages: [{ type: 'text', text }] }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    return json({ error: r.status === 429 ? 'quota' : r.status === 401 ? 'bad_token' : 'line_error', status: r.status, detail: t.slice(0, 200) }, 502);
  }
  return json({ ok: true });
});
