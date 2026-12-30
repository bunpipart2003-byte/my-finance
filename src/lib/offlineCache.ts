/** สำเนาข้อมูลล่าสุดในเครื่อง (IndexedDB ของแอป) ใช้อ่านอย่างเดียวตอนไม่มีอินเทอร์เน็ต ไม่ส่งไปที่ไหน
 *  การบันทึกหรือแก้ไขยังทำผ่านฐานข้อมูลออนไลน์เท่านั้น จึงไม่มีรายการซ้ำหรือค้างส่ง */
const DB = 'mf-cache', STORE = 'snap';
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
export interface Snap<T> { uid: string; at: number; data: T; flags: { game: boolean; quick: boolean; wallet: boolean } }
export async function saveSnap<T>(s: Snap<T>): Promise<void> {
  try { const db = await open(); await new Promise<void>((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(s, 'last'); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); } catch { /* ไม่เป็นไร */ }
}
export async function loadSnap<T>(uid: string): Promise<Snap<T> | null> {
  try {
    const db = await open();
    const s = await new Promise<Snap<T> | undefined>((res, rej) => { const q = db.transaction(STORE, 'readonly').objectStore(STORE).get('last'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    return s && s.uid === uid ? s : null;
  } catch { return null; }
}
export async function clearSnap(): Promise<void> {
  try { const db = await open(); await new Promise<void>((res) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete('last'); t.oncomplete = () => res(); t.onerror = () => res(); }); } catch { /* ignore */ }
}
