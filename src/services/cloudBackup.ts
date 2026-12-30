import { supabase } from '../lib/supabase';
import { makeBackup } from './backup';
import type { AppData } from '../lib/types';

/** สำรองข้อมูลขึ้นคลาวด์ (Supabase Storage ของผู้ใช้เอง โฟลเดอร์ของตัวเองเท่านั้น) เก็บล่าสุด 10 ไฟล์ */
const BUCKET = 'backups', KEEP = 10;
export interface CloudFile { name: string; at: string; size: number }
const friendly = (e: unknown) => { const m = e instanceof Error ? e.message : String(e); return /bucket|not found/i.test(m) ? new Error('ยังไม่มีที่เก็บบนคลาวด์ กรุณารัน migration_006.sql ใน Supabase ก่อน') : e instanceof Error ? e : new Error(m); };

export async function listCloud(uid: string): Promise<CloudFile[]> {
  const { data, error } = await supabase.storage.from(BUCKET).list(uid, { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  if (error) throw friendly(error);
  return (data ?? []).filter((f) => f.name.endsWith('.json')).map((f) => ({ name: f.name, at: f.created_at ?? '', size: Number((f.metadata as { size?: number } | null)?.size ?? 0) }));
}
export async function uploadCloud(uid: string, d: AppData): Promise<void> {
  const name = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  const blob = new Blob([JSON.stringify(makeBackup(d))], { type: 'application/json' });
  const { error } = await supabase.storage.from(BUCKET).upload(`${uid}/${name}`, blob, { contentType: 'application/json', upsert: false });
  if (error) throw friendly(error);
  const all = await listCloud(uid);
  const old = all.slice(KEEP).map((f) => `${uid}/${f.name}`);
  if (old.length) await supabase.storage.from(BUCKET).remove(old);
}
export async function downloadCloud(uid: string, name: string): Promise<unknown> {
  const { data, error } = await supabase.storage.from(BUCKET).download(`${uid}/${name}`);
  if (error) throw friendly(error);
  return JSON.parse(await data.text());
}
export async function deleteCloud(uid: string, name: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([`${uid}/${name}`]);
  if (error) throw friendly(error);
}
