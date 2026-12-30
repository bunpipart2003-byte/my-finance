import { supabase } from '../lib/supabase';
import { uuid } from '../lib/format';

const BUCKET = 'receipts';

/** ย่อรูปก่อนอัปโหลด ให้ไฟล์เล็กลง */
async function shrink(file: File, max = 1600): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('รองรับเฉพาะไฟล์รูปภาพ');
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.82));
}

export async function uploadReceipt(userId: string, file: File): Promise<string> {
  const blob = await shrink(file);
  if (blob.size > 5 * 1024 * 1024) throw new Error('รูปใหญ่เกิน 5 MB');
  const path = `${userId}/${uuid()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

export async function receiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteReceipt(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}

// ---------- รูปโปรไฟล์ (ที่เก็บเดียวกับใบเสร็จ ในโฟลเดอร์ของผู้ใช้ ชื่อไฟล์คงที่) ----------
export const avatarPath = (userId: string) => `${userId}/avatar.jpg`;
export async function uploadAvatar(userId: string, file: File): Promise<void> {
  const blob = await shrink(file, 600);
  const { error } = await supabase.storage.from(BUCKET).upload(avatarPath(userId), blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}
export async function avatarUrl(userId: string): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).list(userId, { search: 'avatar.jpg', limit: 1 });
  if (!data?.some((f) => f.name === 'avatar.jpg')) return null;
  const { data: s } = await supabase.storage.from(BUCKET).createSignedUrl(avatarPath(userId), 3600);
  return s?.signedUrl ? `${s.signedUrl}&v=${Date.now()}` : null;
}
export async function removeAvatar(userId: string) { await supabase.storage.from(BUCKET).remove([avatarPath(userId)]); }
