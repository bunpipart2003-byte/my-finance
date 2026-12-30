import { useCallback, useEffect, useState } from 'react';

/** การลงทุนที่กรอกเอง (หุ้น กองทุน ทอง คริปโต อื่น ๆ)
 *  เก็บในเครื่องนี้ (localStorage แยกตามบัญชีผู้ใช้) และรวมอยู่ในไฟล์สำรองข้อมูลและสำรองอัตโนมัติ
 *  ไม่เชื่อมกับแอปลงทุนใด ๆ ไม่ดึงราคาเอง ผู้ใช้อัปเดตมูลค่าเอง ไม่กระทบยอดเงิน รายรับ รายจ่ายเดิม */
export type InvestKind = 'stock' | 'fund' | 'gold' | 'crypto' | 'other';
export const KIND_LABEL: Record<InvestKind, string> = { stock: 'หุ้น', fund: 'กองทุน', gold: 'ทองคำ', crypto: 'คริปโต', other: 'อื่น ๆ' };
export interface Holding { id: string; name: string; kind: InvestKind; platform: string; units: number | null; cost: number; value: number; updated_at: string }

const key = (uid: string) => `mf_invest_${uid}`;
const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? r2(n) : 0; };
export function normHolding(x: Partial<Holding>): Holding | null {
  if (!x || typeof x.id !== 'string' || !x.id || typeof x.name !== 'string' || !x.name.trim()) return null;
  const kind = (['stock', 'fund', 'gold', 'crypto', 'other'] as const).includes(x.kind as InvestKind) ? (x.kind as InvestKind) : 'other';
  const u = x.units == null || x.units === ('' as unknown) ? null : Number(x.units);
  return { id: x.id, name: x.name.trim().slice(0, 60), kind, platform: String(x.platform ?? '').trim().slice(0, 30), units: u != null && Number.isFinite(u) && u >= 0 ? u : null,
    cost: num(x.cost), value: num(x.value), updated_at: typeof x.updated_at === 'string' ? x.updated_at : new Date().toISOString() };
}
export function loadHoldings(uid: string | undefined | null): Holding[] {
  if (!uid) return [];
  try { const a = JSON.parse(localStorage.getItem(key(uid)) || '[]'); return Array.isArray(a) ? a.map(normHolding).filter((h): h is Holding => !!h) : []; } catch { return []; }
}
export function saveHoldings(uid: string, list: Holding[]) {
  localStorage.setItem(key(uid), JSON.stringify(list));
  window.dispatchEvent(new Event('mf-invest'));
}
/** รวมจากไฟล์สำรอง: เพิ่มหรือทับตามรหัส ไม่ลบรายการที่มีอยู่ คืนจำนวนที่เพิ่ม/อัปเดต */
export function mergeHoldings(uid: string, incoming: unknown): number {
  if (!Array.isArray(incoming)) return 0;
  const cur = loadHoldings(uid), map = new Map(cur.map((h) => [h.id, h]));
  let n = 0;
  for (const x of incoming) { const h = normHolding(x as Partial<Holding>); if (h) { map.set(h.id, h); n++; } }
  if (n) saveHoldings(uid, [...map.values()]);
  return n;
}
export function investTotals(list: Holding[]) {
  const value = r2(list.reduce((s, h) => s + h.value, 0)), cost = r2(list.reduce((s, h) => s + h.cost, 0));
  const gain = r2(value - cost);
  const byKind = (Object.keys(KIND_LABEL) as InvestKind[]).map((k) => ({ kind: k, name: KIND_LABEL[k], value: r2(list.filter((h) => h.kind === k).reduce((s, h) => s + h.value, 0)) })).filter((x) => x.value > 0);
  return { value, cost, gain, pct: cost > 0 ? (gain / cost) * 100 : 0, byKind };
}
export function useHoldings(uid: string | undefined | null) {
  const [list, setList] = useState<Holding[]>(() => loadHoldings(uid));
  useEffect(() => {
    setList(loadHoldings(uid));
    const on = () => setList(loadHoldings(uid));
    window.addEventListener('mf-invest', on); window.addEventListener('storage', on);
    return () => { window.removeEventListener('mf-invest', on); window.removeEventListener('storage', on); };
  }, [uid]);
  const save = useCallback((next: Holding[]) => { if (uid) saveHoldings(uid, next); }, [uid]);
  return { list, save };
}
