import { DEBT_TYPES_LIST } from './debtTypes';
import { round2 } from './format';
import type { Debt } from './types';

export type FieldKey = 'name' | 'type' | 'principal' | 'opening' | 'rate' | 'monthly' | 'due';

export const FIELDS: { key: FieldKey; label: string; required?: boolean; words: string[] }[] = [
  { key: 'name', label: 'ชื่อเจ้าหนี้', required: true, words: ['ชื่อเจ้าหนี้', 'เจ้าหนี้', 'ชื่อหนี้', 'ชื่อ', 'creditor', 'name', 'lender'] },
  { key: 'type', label: 'ประเภทหนี้', words: ['ประเภท', 'ประเภทหนี้', 'type', 'category'] },
  { key: 'principal', label: 'ยอดหนี้เริ่มต้น', required: true, words: ['ยอดหนี้เริ่มต้น', 'ยอดเริ่มต้น', 'เงินต้น', 'ยอดกู้', 'ยอดหนี้', 'วงเงิน', 'principal', 'amount', 'total'] },
  { key: 'opening', label: 'ยอดหนี้คงเหลือ', words: ['ยอดหนี้คงเหลือ', 'ยอดคงเหลือ', 'คงเหลือ', 'remaining', 'balance', 'outstanding'] },
  { key: 'rate', label: 'ดอกเบี้ย (% ต่อปี)', words: ['ดอกเบี้ย', 'อัตราดอกเบี้ย', 'interest', 'rate', 'apr'] },
  { key: 'monthly', label: 'ยอดผ่อนต่อเดือน', words: ['ยอดผ่อนต่อเดือน', 'ยอดผ่อน', 'ผ่อนต่อเดือน', 'ผ่อน', 'งวดละ', 'ค่างวด', 'monthly', 'installment', 'payment'] },
  { key: 'due', label: 'วันครบกำหนด (วันที่)', words: ['วันครบกำหนด', 'ครบกำหนด', 'วันที่ชำระ', 'วันจ่าย', 'กำหนดชำระ', 'due', 'due day', 'due date'] },
];

export type Mapping = Partial<Record<FieldKey, number>>;
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[\s_\-().%/:]+/g, '');

/** เดาว่าคอลัมน์ไหนคือข้อมูลอะไร จากหัวตาราง */
export function guessMapping(headers: string[]): Mapping {
  const m: Mapping = {};
  const used = new Set<number>();
  // หาแบบตรงทั้งคำก่อน แล้วค่อยหาแบบมีคำนั้นอยู่ (คำยาวก่อน กันจับผิด เช่น "ยอดหนี้คงเหลือ" กับ "ยอดหนี้")
  for (const pass of ['exact', 'contains'] as const) {
    for (const f of FIELDS) {
      if (m[f.key] !== undefined) continue;
      const words = [...f.words].sort((a, b) => b.length - a.length).map(norm);
      const i = headers.findIndex((h, idx) => !used.has(idx) && words.some((w) => (pass === 'exact' ? norm(h) === w : norm(h).includes(w))));
      if (i >= 0) { m[f.key] = i; used.add(i); }
    }
  }
  return m;
}

/** หาแถวหัวตาราง: แถวแรกที่มีชื่อเจ้าหนี้หรือยอดหนี้ ภายใน 10 แถวแรก */
export function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const g = guessMapping((rows[i] ?? []).map(String));
    if (g.name !== undefined && g.principal !== undefined) return i;
  }
  return 0;
}

export function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[,\s฿บาท%]/g, '').replace(/[^\d.\-]/g, '');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** วันครบกำหนด: รับ "15", "ทุกวันที่ 15", วันที่เต็ม หรือวันที่ของ Excel */
export function toDueDay(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date && !isNaN(v.getTime())) return v.getDate();
  const s = String(v).trim();
  const full = s.match(/^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})/);
  if (full) {
    // 15/01/2569 หรือ 2026-01-15
    const a = Number(full[1]), c = Number(full[3]);
    const d = full[1].length === 4 ? c : a;
    return d >= 1 && d <= 31 ? d : null;
  }
  const n = toNumber(s);
  if (n === null) return null;
  if (n > 31 && n < 80000) { // เลขวันที่ของ Excel
    const d = new Date(Math.round((n - 25569) * 86400000));
    return d.getUTCDate();
  }
  const d = Math.round(n);
  return d >= 1 && d <= 31 ? d : null;
}

function toType(v: unknown): string {
  const s = String(v ?? '').trim();
  if (!s) return 'อื่น ๆ';
  const hit = DEBT_TYPES_LIST.find((t) => norm(t) === norm(s) || norm(s).includes(norm(t)) || norm(t).includes(norm(s)));
  return hit ?? s.slice(0, 40);
}

export interface ParsedDebt {
  row: number; // เลขแถวในไฟล์ (นับจาก 1)
  data: { creditor_name: string; debt_type: string; principal: number; opening_balance: number; interest_rate: number; monthly_payment: number; due_day: number | null } | null;
  errors: string[];
  duplicate: boolean;
}

const dupKey = (name: string, principal: number) => `${norm(name)}|${round2(principal)}`;

export function parseRows(rows: unknown[][], headerRow: number, m: Mapping, existing: Debt[]): ParsedDebt[] {
  const seen = new Set(existing.map((d) => dupKey(d.creditor_name, Number(d.principal))));
  const out: ParsedDebt[] = [];
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const get = (k: FieldKey) => (m[k] === undefined ? undefined : row[m[k]!]);
    if (row.every((c) => c === null || c === undefined || String(c).trim() === '')) continue;
    const errors: string[] = [];
    const name = String(get('name') ?? '').trim().slice(0, 100);
    if (!name) errors.push('ไม่มีชื่อเจ้าหนี้');
    let principal = toNumber(get('principal'));
    let opening = toNumber(get('opening'));
    if (principal === null && opening !== null) principal = opening; // มีแต่ยอดคงเหลือ
    if (principal === null || principal <= 0) errors.push('ยอดหนี้เริ่มต้นต้องมากกว่า 0');
    if (opening === null) opening = principal;
    if (principal !== null && opening !== null && opening > principal) errors.push('ยอดคงเหลือมากกว่ายอดเริ่มต้น');
    if (opening !== null && opening < 0) errors.push('ยอดคงเหลือติดลบ');
    const rate = toNumber(get('rate')) ?? 0;
    if (rate < 0 || rate > 100) errors.push('ดอกเบี้ยต้องอยู่ระหว่าง 0–100');
    const monthly = toNumber(get('monthly')) ?? 0;
    if (monthly < 0) errors.push('ยอดผ่อนติดลบ');
    const rawDue = get('due');
    const due = toDueDay(rawDue);
    if (rawDue !== undefined && rawDue !== null && String(rawDue).trim() !== '' && due === null) errors.push('อ่านวันครบกำหนดไม่ได้');
    if (errors.length) { out.push({ row: r + 1, data: null, errors, duplicate: false }); continue; }
    const key = dupKey(name, principal!);
    const duplicate = seen.has(key);
    seen.add(key);
    out.push({
      row: r + 1, errors, duplicate,
      data: { creditor_name: name, debt_type: toType(get('type')), principal: round2(principal!), opening_balance: round2(opening!), interest_rate: round2(rate), monthly_payment: round2(monthly), due_day: due },
    });
  }
  return out;
}

/** อ่านไฟล์ .xlsx .xls หรือ .csv เป็นตาราง */
export async function readSheet(file: File): Promise<{ sheets: string[]; rowsOf: (name: string) => unknown[][] }> {
  const XLSX = await import('xlsx');
  if (file.size > 5 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 5 MB');
  const isCsv = /\.csv$/i.test(file.name) || file.type === 'text/csv';
  const wb = isCsv
    ? XLSX.read(await file.text(), { type: 'string', cellDates: true, raw: false })
    : XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  if (!wb.SheetNames.length) throw new Error('ไม่พบข้อมูลในไฟล์');
  return {
    sheets: wb.SheetNames,
    rowsOf: (name) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: null, blankrows: false, raw: true }),
  };
}

export const TEMPLATE_HEADERS = FIELDS.map((f) => f.label);
