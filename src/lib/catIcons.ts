import { Banknote, Briefcase, Bus, Car, Coffee, Film, Fuel, Gift, GraduationCap, HandCoins, Heart, Home, Lightbulb, PawPrint, PiggyBank, Plane, Receipt, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sparkles, Stethoscope, TrendingUp, Utensils, Wifi, type LucideIcon } from 'lucide-react';

/** เลือกไอคอนหมวดจากชื่อหมวด (หมวดในฐานข้อมูลไม่มีช่องไอคอน จึงเดาจากคำในชื่อ) */
const RULES: [RegExp, LucideIcon, string][] = [
  [/กาแฟ|ชา|เครื่องดื่ม|coffee/i, Coffee, '#b45309'],
  [/อาหาร|ข้าว|กิน|food|meal/i, Utensils, '#ea580c'],
  [/น้ำมัน|fuel|gas/i, Fuel, '#0f766e'],
  [/เดินทาง|รถ|แท็กซี่|bts|mrt|taxi|grab/i, Bus, '#0284c7'],
  [/ที่พัก|ค่าเช่า|บ้าน|คอนโด|rent|home/i, Home, '#7c3aed'],
  [/น้ำ.*ไฟ|ไฟฟ้า|ประปา|utility/i, Lightbulb, '#ca8a04'],
  [/โทรศัพท์|มือถือ|phone/i, Smartphone, '#2563eb'],
  [/เน็ต|internet|wifi/i, Wifi, '#2563eb'],
  [/ช้อป|shopping/i, ShoppingBag, '#db2777'],
  [/ซุปเปอร์|ตลาด|ของใช้|grocery/i, ShoppingCart, '#16a34a'],
  [/เสื้อ|แฟชั่น|clothes/i, Shirt, '#db2777'],
  [/บันเทิง|หนัง|เกม|movie|game/i, Film, '#9333ea'],
  [/สุขภาพ|หมอ|ยา|โรงพยาบาล|health/i, Stethoscope, '#dc2626'],
  [/การศึกษา|เรียน|หนังสือ|course/i, GraduationCap, '#4f46e5'],
  [/สัตว์|หมา|แมว|pet/i, PawPrint, '#a16207'],
  [/เที่ยว|ตั๋ว|travel|flight/i, Plane, '#0891b2'],
  [/ของขวัญ|gift/i, Gift, '#e11d48'],
  [/ทำบุญ|บริจาค|donat/i, Heart, '#e11d48'],
  [/ประกัน|ภาษี|บิล|bill|tax/i, Receipt, '#475569'],
  [/รถยนต์|ซ่อม/i, Car, '#0f766e'],
  [/เงินเดือน|salary/i, Briefcase, '#059669'],
  [/ot|โอที/i, TrendingUp, '#059669'],
  [/โบนัส|bonus/i, Sparkles, '#d97706'],
  [/เสริม|ขาย|freelance/i, HandCoins, '#059669'],
  [/ออม|ดอกเบี้ย|ปันผล|saving/i, PiggyBank, '#059669'],
];

export function catIcon(name: string | null | undefined, income?: boolean): { Icon: LucideIcon; color: string } {
  const n = name ?? '';
  for (const [re, Icon, color] of RULES) if (re.test(n)) return { Icon, color };
  return income ? { Icon: Banknote, color: '#059669' } : { Icon: Receipt, color: '#64748b' };
}
