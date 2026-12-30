import { normText, parseDocDate } from './scanParse';
import { catIcon } from './catIcons';
import type { TxType } from './types';

export interface QuickGuess { type: TxType; amount: number | null; categoryName: string | null; note: string }

const INCOME_RE = /เงินเดือน|รายรับ|ได้เงิน|รับเงิน|เงินเข้า|โอนเข้า|โบนัส|ขายได้|ค่าจ้าง|รายได้|salary|income|bonus/i;
// คำที่มักพูดถึง จับคู่กับคำในชื่อหมวด
const SYN: [RegExp, RegExp][] = [
  [/อาหาร/, /กาแฟ|ข้าว|กิน|ชา|ขนม|ก๋วยเตี๋ยว|ร้านอาหาร|มื้อ|อาหาร|ส้มตำ|หมูกระทะ|ชาบู|food/i],
  [/เดินทาง/, /แท็กซี่|รถ|bts|mrt|วิน|grab|bolt|น้ำมัน|ทางด่วน|ตั๋ว/i],
  [/ไฟ|น้ำ/, /ค่าไฟ|ค่าน้ำ|ไฟฟ้า|ประปา/],
  [/โทรศัพท์/, /เติมเงิน|ค่าเน็ต|อินเทอร์เน็ต|มือถือ/],
  [/ช้อป/, /ซื้อ|shopee|lazada|เสื้อ|รองเท้า/i],
  [/บันเทิง/, /หนัง|เกม|คอนเสิร์ต|netflix|spotify|youtube/i],
  [/ที่พัก/, /ค่าเช่า|ค่าห้อง|คอนโด|หอ/],
];
const MULT: Record<string, number> = { 'ร้อย': 100, 'พัน': 1000, 'k': 1000, 'หมื่น': 10000, 'แสน': 100000 };

/** แยกข้อความสั้น ๆ เช่น "ค่ากาแฟ 65" หรือ "เงินเดือนเข้า 25,000" เป็นรายการ (ไม่เดาจำนวนเงินถ้าไม่มีตัวเลข) */
export function parseQuick(input: string, cats: { income: string[]; expense: string[] }): QuickGuess {
  const t = normText(input);
  let amount: number | null = null;
  let rest = t;
  const all = [...t.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s*(ร้อย|พัน|หมื่น|แสน|k|K)?\s*(?:บาท|฿|baht)?/g)];
  const m = all[all.length - 1];
  if (m) {
    const base = Number(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : ''));
    amount = base * (m[3] ? MULT[m[3].toLowerCase()] ?? 1 : 1);
    if (!(amount > 0)) amount = null;
    rest = (t.slice(0, m.index) + t.slice((m.index ?? 0) + m[0].length)).replace(/\s+/g, ' ').trim();
  }
  const type: TxType = INCOME_RE.test(t) ? 'income' : 'expense';
  const list = type === 'income' ? cats.income : cats.expense;
  let best: string | null = null, score = 0;
  const textIcon = catIcon(rest, type === 'income').Icon;
  for (const name of list) {
    const parts = name.split(/และ|,|\//).map((x) => x.trim().replace(/^ค่า/, '')).filter((x) => x.length >= 2);
    let s = 0;
    if (t.includes(name)) s = 4;
    else if (parts.some((p) => t.includes(p))) s = 3;
    else if (SYN.some(([cat, re]) => cat.test(name) && re.test(t))) s = 2;
    else if (catIcon(name, type === 'income').Icon === textIcon && rest) s = 1;
    if (s > score) { score = s; best = name; }
  }
  return { type, amount, categoryName: best, note: rest.slice(0, 200) };
}

export interface ReceiptGuess { total: number | null; totalSure: boolean; date: string | null; shop: string | null }
const TOTAL_STRONG = /(ยอด)?รวม\s*(ทั้งสิ้น|สุทธิ)|ยอดสุทธิ|grand\s*total|net\s*total|total\s*due|amount\s*due|ยอดชำระ/i;
const TOTAL_WEAK = /รวม|total|จำนวนเงิน|amount/i;
const SKIP = /ส่วนลด|discount|vat|ภาษี|เงินทอน|change|รับเงิน|cash|tax/i;
const MONEY = /(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+\.\d{2}|\d+)/g;

/** หายอดรวมจากใบเสร็จ: ต้องเจอคำว่า รวม/Total ในบรรทัดเดียวกันเท่านั้น ไม่เดาจากตัวเลขที่ใหญ่ที่สุด */
export function parseReceipt(lines: { text: string; conf: number }[]): ReceiptGuess {
  const L = lines.map((l) => ({ t: normText(l.text), c: l.conf }));
  const pick = (re: RegExp) => {
    for (let i = L.length - 1; i >= 0; i--) {
      if (!re.test(L[i].t) || SKIP.test(L[i].t.replace(re, ''))) continue;
      const nums = [...L[i].t.matchAll(MONEY)].map((x) => Number(x[1].replace(/,/g, ''))).filter((n) => n > 0);
      if (nums.length) return { v: nums[nums.length - 1], c: L[i].c };
    }
    return null;
  };
  const strong = pick(TOTAL_STRONG), weak = strong ? null : pick(TOTAL_WEAK);
  const hit = strong ?? weak;
  let date: string | null = null;
  for (const l of L) { const d = parseDocDate(l.t); if (d) { date = d; break; } }
  const shop = L.find((l) => /[ก-๙A-Za-z]{3,}/.test(l.t) && !/ใบเสร็จ|receipt|tax invoice|เลขที่|tel|โทร/i.test(l.t))?.t.slice(0, 60) ?? null;
  return { total: hit?.v ?? null, totalSure: !!strong && (hit?.c ?? 0) >= 75, date, shop };
}
