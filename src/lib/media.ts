/** ศูนย์รูปและวิดีโอ: ผู้ใช้เลือกรูปหรือวิดีโอจากเครื่องเองสำหรับแต่ละช่อง เก็บใน IndexedDB ของแอปบนเครื่องนี้เท่านั้น
 *  ไม่อัปโหลดขึ้นเซิร์ฟเวอร์ ไม่อยู่ในโค้ด ไฟล์ติดตั้ง หรือไฟล์สำรองข้อมูล เก็บไฟล์เดิมทุกไบต์
 *  ใช้ฐานข้อมูลเดิมของตัวละคร: ช่องตัวละครยังใช้คีย์เดิม (front, side) และหน้า PIN ใช้คีย์เดิม (lockVideo) ของที่ตั้งไว้แล้วจึงไม่หาย */
export type Kind = 'image' | 'video';
export type Fit = 'cover' | 'contain';
export type Pos = 'center' | 'top' | 'bottom';
export type Role = 'bg' | 'figure' | 'banner';
export interface Prefs { on: boolean; opacity: number; blur: number; fit: Fit; pos: Pos; tint: number }
export interface SlotDef { id: string; key: string; label: string; hint: string; group: string; role: Role; def: Prefs }

const BG = (opacity: number, blur = 2): Prefs => ({ on: true, opacity, blur, fit: 'cover', pos: 'center', tint: 40 });
const FIG: Prefs = { on: true, opacity: 100, blur: 0, fit: 'contain', pos: 'bottom', tint: 0 };
const BAN: Prefs = { on: true, opacity: 90, blur: 0, fit: 'cover', pos: 'center', tint: 20 };

export const SLOTS: SlotDef[] = [
  { id: 'app_bg', key: 'm:app_bg', label: 'พื้นหลังทุกหน้า', hint: 'ใช้กับทุกหน้าที่ไม่ได้ตั้งพื้นหลังเฉพาะ', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_home', key: 'm:page_home', label: 'หน้าหลัก', hint: 'พื้นหลังเฉพาะหน้าหลัก', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_transactions', key: 'm:page_transactions', label: 'หน้ารายการ', hint: 'พื้นหลังเฉพาะหน้ารายการรับจ่าย', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_goals', key: 'm:page_goals', label: 'หน้าเป้าหมาย', hint: 'พื้นหลังเฉพาะหน้าเป้าหมายออม', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_debts', key: 'm:page_debts', label: 'หน้าหนี้สิน', hint: 'พื้นหลังเฉพาะหน้าหนี้สิน', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_reports', key: 'm:page_reports', label: 'หน้ารายงาน', hint: 'พื้นหลังเฉพาะหน้ารายงาน', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'page_menu', key: 'm:page_menu', label: 'หน้าเมนู', hint: 'พื้นหลังเฉพาะหน้าเมนู', group: 'พื้นหลังหน้า', role: 'bg', def: BG(10) },
  { id: 'lock', key: 'lockVideo', label: 'หน้าใส่ PIN', hint: 'พื้นหลังจาง ๆ หลังหน้าใส่ PIN', group: 'หน้าพิเศษ', role: 'bg', def: BG(14) },
  { id: 'auth', key: 'm:auth', label: 'หน้าเข้าสู่ระบบ', hint: 'พื้นหลังหน้าเข้าสู่ระบบและสมัคร', group: 'หน้าพิเศษ', role: 'bg', def: BG(18) },
  { id: 'splash', key: 'm:splash', label: 'หน้าโหลดตอนเปิดแอป', hint: 'พื้นหลังหน้าโหลดในแอป', group: 'หน้าพิเศษ', role: 'bg', def: BG(20) },
  { id: 'home_hero', key: 'm:home_hero', label: 'การ์ดยอดเงินหน้าหลัก', hint: 'อยู่หลังการ์ดยอดเงิน ตัวเลขอยู่ด้านบนเสมอ', group: 'ส่วนในหน้า', role: 'bg', def: { ...BG(22, 0), tint: 55 } },
  { id: 'profile_cover', key: 'm:profile_cover', label: 'หน้าปกโปรไฟล์', hint: 'แถบปกด้านบนหน้าโปรไฟล์', group: 'ส่วนในหน้า', role: 'banner', def: BAN },
  { id: 'goal_cover', key: 'm:goal_cover', label: 'ปกเป้าหมายเริ่มต้น', hint: 'ใช้กับเป้าหมายที่ยังไม่ได้ใส่รูปเอง', group: 'ส่วนในหน้า', role: 'banner', def: { ...BAN, opacity: 100, tint: 0 } },
  { id: 'empty', key: 'm:empty', label: 'หน้าว่าง', hint: 'แทนตัวละครตอนหน้ายังไม่มีข้อมูล', group: 'ส่วนในหน้า', role: 'figure', def: FIG },
  { id: 'celebrate', key: 'm:celebrate', label: 'ป๊อปอัปฉลอง', hint: 'แทนตัวละครตอนทำสำเร็จหรือได้รางวัล', group: 'ส่วนในหน้า', role: 'figure', def: FIG },
  { id: 'char_front', key: 'front', label: 'ตัวละครมองด้านหน้า', hint: 'ใช้ตอนดีใจ ยิ้ม ให้กำลังใจ', group: 'ตัวละคร', role: 'figure', def: FIG },
  { id: 'char_side', key: 'side', label: 'ตัวละครมองด้านข้าง', hint: 'ใช้ตอนสบาย ๆ ง่วง กังวล', group: 'ตัวละคร', role: 'figure', def: FIG },
];
export const slotDef = (id: string) => SLOTS.find((s) => s.id === id)!;
/** พื้นหลังของหน้าตามเส้นทาง ถ้าไม่ได้ตั้งเฉพาะหน้า ใช้พื้นหลังทุกหน้า */
export function pageSlot(path: string): string {
  if (path === '/' || path === '') return 'page_home';
  if (path.startsWith('/transactions')) return 'page_transactions';
  if (path.startsWith('/goals')) return 'page_goals';
  if (path.startsWith('/debts')) return 'page_debts';
  if (path.startsWith('/reports')) return 'page_reports';
  if (path.startsWith('/tools')) return 'page_menu';
  return 'app_bg';
}

const DB = 'mf-character', STORE = 'images';
const IMAX = 15 * 1024 * 1024, VMAX = 60 * 1024 * 1024;
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => { const t = db.transaction(STORE, mode); const q = fn(t.objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
export const kindOf = (type: string): Kind | null => (/^image\/(png|jpeg|webp|gif)$/.test(type) ? 'image' : /^video\/(mp4|webm|quicktime)$/.test(type) ? 'video' : null);
const EXT: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
/** บางเครื่องไม่บอกชนิดไฟล์ ให้ดูจากนามสกุลแทน */
export const typeOf = (f: { type: string; name?: string }) => (kindOf(f.type) ? f.type : EXT[(f.name ?? '').split('.').pop()?.toLowerCase() ?? ''] ?? f.type);
export function checkFile(f: File): Kind {
  const k = kindOf(typeOf(f));
  if (!k) throw new Error('รองรับรูป PNG, JPG, WebP, GIF และวิดีโอ MP4, WebM, MOV');
  if (k === 'image' && f.size > IMAX) throw new Error('รูปใหญ่เกิน 15 MB');
  if (k === 'video' && f.size > VMAX) throw new Error('วิดีโอใหญ่เกิน 60 MB');
  return k;
}
export async function getMedia(id: string): Promise<Blob | null> { try { return (await tx<Blob | undefined>('readonly', (s) => s.get(slotDef(id).key))) ?? null; } catch { return null; } }
export async function putMedia(id: string, f: File): Promise<void> { checkFile(f); await tx('readwrite', (s) => s.put(f.slice(0, f.size, typeOf(f)), slotDef(id).key)); }
export async function delMedia(id: string): Promise<void> { await tx('readwrite', (s) => s.delete(slotDef(id).key)); }

const PK = 'mf_media_prefs';
const clamp = (n: unknown, lo: number, hi: number, d: number) => { const v = Number(n); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d; };
export function normPrefs(id: string, p: Partial<Prefs> | undefined): Prefs {
  const d = slotDef(id).def; const o = p ?? {};
  return { on: o.on !== false, opacity: clamp(o.opacity, 5, 100, d.opacity), blur: clamp(o.blur, 0, 12, d.blur), tint: clamp(o.tint, 0, 80, d.tint),
    fit: o.fit === 'contain' || o.fit === 'cover' ? o.fit : d.fit, pos: o.pos === 'top' || o.pos === 'bottom' || o.pos === 'center' ? o.pos : d.pos };
}
export function getAllPrefs(): Record<string, Prefs> {
  let raw: Record<string, Partial<Prefs>> = {};
  try { raw = JSON.parse(localStorage.getItem(PK) || '{}') || {}; } catch { raw = {}; }
  // ย้ายค่าวิดีโอหน้า PIN ที่ตั้งไว้ในรุ่นก่อน (เปิดปิดและความจาง)
  if (!raw.lock) { try { const o = JSON.parse(localStorage.getItem('mf_lock_video') || 'null'); if (o) raw.lock = { on: o.on !== false, opacity: o.opacity }; } catch { /* ignore */ } }
  return Object.fromEntries(SLOTS.map((s) => [s.id, normPrefs(s.id, raw[s.id])]));
}
export function savePrefs(id: string, p: Prefs) {
  try { const raw = JSON.parse(localStorage.getItem(PK) || '{}') || {}; raw[id] = normPrefs(id, p); localStorage.setItem(PK, JSON.stringify(raw)); } catch { /* ignore */ }
}
export function resetPrefs(id: string) {
  try { const raw = JSON.parse(localStorage.getItem(PK) || '{}') || {}; delete raw[id]; localStorage.setItem(PK, JSON.stringify(raw)); if (id === 'lock') localStorage.removeItem('mf_lock_video'); } catch { /* ignore */ }
}
export const objPos = (p: Pos) => (p === 'top' ? 'center top' : p === 'bottom' ? 'center bottom' : 'center');
