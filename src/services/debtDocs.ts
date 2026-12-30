import { supabase } from '../lib/supabase';
import { uuid } from '../lib/format';

const BUCKET = 'debt-docs';

export async function uploadDebtDoc(userId: string, file: Blob, name: string): Promise<string> {
  if (file.size > 10 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 10 MB');
  const ext = /pdf/i.test(file.type) ? 'pdf' : 'jpg';
  const path = `${userId}/${uuid()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg'), upsert: false });
  if (error) throw error;
  void name;
  return path;
}
export async function debtDocUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error) throw error;
  return data.signedUrl;
}
export async function deleteDebtDoc(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}
