import { useEffect, useState } from 'react';

/** ปรับแต่งหน้าหลัก: เลือกแสดงหรือซ่อน และเรียงลำดับส่วนต่าง ๆ (การ์ดยอดเงินอยู่บนสุดเสมอ) เก็บในเครื่อง */
export const HOME_SECTIONS: { id: string; label: string }[] = [
  { id: 'mission', label: 'ตัวละครและภารกิจวันนี้' }, { id: 'recurring', label: 'รายการประจำรอยืนยัน' }, { id: 'health', label: 'คะแนนสุขภาพการเงิน' },
  { id: 'summary', label: 'สรุปประจำเดือน (ช่วงต้นและปลายเดือน)' }, { id: 'chart', label: 'กราฟรายรับรายจ่าย' }, { id: 'goals', label: 'เป้าหมายเงินออม' },
  { id: 'upcoming', label: 'ต้องติดตาม' }, { id: 'tools', label: 'ปุ่มลัดเครื่องมือ' }, { id: 'budgetsWide', label: 'งบประมาณเดือนนี้ (จอคอม)' }, { id: 'recent', label: 'รายการล่าสุด' },
];
export interface HomeLayout { order: string[]; hidden: string[]; wide?: string[] }
const K = 'mf_home_layout';
export function getHomeLayout(): HomeLayout {
  const ids = HOME_SECTIONS.map((s) => s.id);
  try {
    const o = JSON.parse(localStorage.getItem(K) || '{}');
    const order = Array.isArray(o.order) ? o.order.filter((x: string) => ids.includes(x)) : [];
    return { order: [...order, ...ids.filter((x) => !order.includes(x))], hidden: Array.isArray(o.hidden) ? o.hidden.filter((x: string) => ids.includes(x)) : [], wide: Array.isArray(o.wide) ? o.wide.filter((x: string) => ids.includes(x)) : [] };
  } catch { return { order: ids, hidden: [], wide: [] }; }
}
export function saveHomeLayout(l: HomeLayout | null) { try { if (l) localStorage.setItem(K, JSON.stringify(l)); else localStorage.removeItem(K); } catch { /* ignore */ } window.dispatchEvent(new Event('mf-home')); }
export function useHomeLayout() {
  const [l, setL] = useState(getHomeLayout());
  useEffect(() => { const on = () => setL(getHomeLayout()); window.addEventListener('mf-home', on); return () => window.removeEventListener('mf-home', on); }, []);
  return l;
}
