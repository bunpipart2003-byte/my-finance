/** ชื่อตัวละครประจำแอป เก็บในเครื่องนี้ รูปหรือวิดีโอของตัวละครอยู่ในศูนย์รูปและวิดีโอ (lib/media.ts ช่อง char_front, char_side) */
export type View = 'front' | 'side';
export const DEFAULT_CHAR_NAME = 'KARINA';
export function getName(): string { try { return localStorage.getItem('mf_char_name') || DEFAULT_CHAR_NAME; } catch { return DEFAULT_CHAR_NAME; } }
export function setName(n: string) { try { localStorage.setItem('mf_char_name', n.trim().slice(0, 24) || DEFAULT_CHAR_NAME); } catch { /* ignore */ } }
