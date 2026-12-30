/** รูปตัวละครประจำแอป: ผู้ใช้เลือกรูปจากเครื่องเอง เก็บใน IndexedDB ของแอปบนเครื่องนี้เท่านั้น
 *  ไม่อัปโหลดขึ้นเซิร์ฟเวอร์ ไม่อยู่ในโค้ดหรือไฟล์ติดตั้ง เก็บไฟล์เดิมทุกไบต์ (ความละเอียด สัดส่วน พื้นหลังโปร่งใสไม่เปลี่ยน) */
export type View = 'front' | 'side';
const DB = 'mf-character', STORE = 'images', MAX = 12 * 1024 * 1024;
export const DEFAULT_CHAR_NAME = 'KARINA';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, mode); const q = fn(t.objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
export async function getImage(v: View): Promise<Blob | null> { try { return (await tx<Blob | undefined>('readonly', (s) => s.get(v))) ?? null; } catch { return null; } }
export async function setImage(v: View, f: File): Promise<void> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP');
  if (f.size > MAX) throw new Error('รูปใหญ่เกิน 12 MB');
  await tx('readwrite', (s) => s.put(f.slice(0, f.size, f.type), v));
}
export async function removeImage(v: View): Promise<void> { await tx('readwrite', (s) => s.delete(v)); }
export function getName(): string { try { return localStorage.getItem('mf_char_name') || DEFAULT_CHAR_NAME; } catch { return DEFAULT_CHAR_NAME; } }
export function setName(n: string) { try { localStorage.setItem('mf_char_name', n.trim().slice(0, 24) || DEFAULT_CHAR_NAME); } catch { /* ignore */ } }

// ---------- วิดีโอพื้นหลังหน้าใส่ PIN (เก็บในเครื่องนี้เท่านั้น) ----------
const VMAX = 60 * 1024 * 1024;
export async function getVideo(): Promise<Blob | null> { try { return (await tx<Blob | undefined>('readonly', (s) => s.get('lockVideo'))) ?? null; } catch { return null; } }
export async function setVideo(f: File): Promise<void> {
  if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) throw new Error('รองรับเฉพาะไฟล์ MP4, WebM หรือ MOV');
  if (f.size > VMAX) throw new Error('วิดีโอใหญ่เกิน 60 MB');
  await tx('readwrite', (s) => s.put(f.slice(0, f.size, f.type), 'lockVideo'));
}
export async function removeVideo(): Promise<void> { await tx('readwrite', (s) => s.delete('lockVideo')); }
export interface VideoPrefs { on: boolean; opacity: number } // opacity 5-40 (%)
export function getVideoPrefs(): VideoPrefs {
  try { const o = JSON.parse(localStorage.getItem('mf_lock_video') || '{}'); return { on: o.on !== false, opacity: Math.min(40, Math.max(5, Number(o.opacity) || 14)) }; } catch { return { on: true, opacity: 14 }; }
}
export function setVideoPrefs(p: VideoPrefs) { try { localStorage.setItem('mf_lock_video', JSON.stringify(p)); } catch { /* ignore */ } }
