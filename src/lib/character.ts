/** ชื่อตัวละครประจำแอป เก็บในเครื่องนี้ รูปหรือวิดีโอของตัวละครอยู่ในศูนย์รูปและวิดีโอ (lib/media.ts ช่อง char_front, char_side) */
export type View = 'front' | 'side';
export const DEFAULT_CHAR_NAME = 'KARINA';
export function getName(): string { try { return localStorage.getItem('mf_char_name') || DEFAULT_CHAR_NAME; } catch { return DEFAULT_CHAR_NAME; } }
export function setName(n: string) { try { localStorage.setItem('mf_char_name', n.trim().slice(0, 24) || DEFAULT_CHAR_NAME); } catch { /* ignore */ } }

/** ตัวละครในแต่ละจุดของแอป: แสดงหรือซ่อน ขนาด ตำแหน่ง และท่า ตั้งได้ทีละจุด */
export type Align = 'left' | 'center' | 'right';
export type Pose = 'auto' | 'front' | 'side';
export interface Spot { show: boolean; size: number; align: Align; pose: Pose }
export interface SpotDef { id: string; label: string; layout: 'row' | 'col'; def: Spot }
const S = (align: Align): Spot => ({ show: true, size: 100, align, pose: 'auto' });
export const SPOTS: SpotDef[] = [
  { id: 'home', label: 'หน้าหลัก (การ์ดภารกิจ)', layout: 'row', def: S('left') },
  { id: 'debts', label: 'หน้าหนี้สิน', layout: 'row', def: S('right') },
  { id: 'goals', label: 'หน้าเป้าหมาย', layout: 'row', def: S('left') },
  { id: 'empty', label: 'หน้าว่าง', layout: 'col', def: S('center') },
  { id: 'auth', label: 'หน้าเข้าสู่ระบบ', layout: 'col', def: S('center') },
  { id: 'splash', label: 'หน้าโหลดตอนเปิดแอป', layout: 'col', def: S('center') },
  { id: 'celebrate', label: 'ป๊อปอัปฉลอง', layout: 'col', def: S('center') },
  { id: 'assistant', label: 'ผู้ช่วย AI', layout: 'col', def: S('center') },
  { id: 'menu', label: 'หน้าเมนู', layout: 'row', def: S('right') },
  { id: 'other', label: 'จุดอื่น ๆ', layout: 'row', def: S('left') },
];
const SK = 'mf_char_spots';
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };
export function getSpots(): Record<string, Spot> {
  let raw: Record<string, Partial<Spot>> = {};
  try { raw = JSON.parse(localStorage.getItem(SK) || '{}') || {}; } catch { raw = {}; }
  return Object.fromEntries(SPOTS.map((s) => { const o = raw[s.id] ?? {}; return [s.id, {
    show: o.show !== false, size: num(o.size, 50, 200, s.def.size),
    align: o.align === 'left' || o.align === 'center' || o.align === 'right' ? o.align : s.def.align,
    pose: o.pose === 'front' || o.pose === 'side' || o.pose === 'auto' ? o.pose : s.def.pose }]; }));
}
export function saveSpots(v: Record<string, Spot>) { try { localStorage.setItem(SK, JSON.stringify(v)); } catch { /* ignore */ } }
