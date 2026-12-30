import { parseDocDate } from './scanParse';
import { uuid } from './format';
import type { AppData, TxType } from './types';

/** อ่าน CSV (รองรับ BOM, ช่องมีเครื่องหมายคำพูด, คั่นด้วย , ; หรือแท็บ) */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/, 1)[0] ?? '';
  const delim = [',', ';', '\t'].map((d) => [d, first.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x));
}

const H: Record<'date' | 'type' | 'cat' | 'amount' | 'note', RegExp> = {
  date: /^(วันที่|วัน|date|วันเวลา|datetime|time|เวลา)/i,
  type: /^(ประเภท|type|ชนิด|รายการประเภท)/i,
  cat: /^(หมวด|หมวดหมู่|category|cat)/i,
  amount: /^(จำนวนเงิน|จำนวน|ยอด|ยอดเงิน|amount|value|เงิน|ราคา)/i,
  note: /^(หมายเหตุ|โน้ต|note|memo|รายละเอียด|description|รายการ)/i,
};
export type Col = keyof typeof H;
export function guessColumns(headers: string[]): Partial<Record<Col, number>> {
  const out: Partial<Record<Col, number>> = {};
  headers.forEach((h, i) => { for (const k of Object.keys(H) as Col[]) if (out[k] === undefined && H[k].test(h.trim())) { out[k] = i; break; } });
  return out;
}

/** วันที่: 2026-12-30, 30/12/2026, 30/12/2569, 30 ธ.ค. 69 พร้อมเวลา 14:00 (ไม่มีเวลาใช้ 12:00) */
export function parseWhen(s: string): string | null {
  const v = s.trim(); if (!v) return null;
  let day: string | null = null;
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) { let y = +iso[1]; if (y > 2400) y -= 543; day = `${y}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`; }
  else day = parseDocDate(v);
  if (!day) return null;
  const tm = v.replace(/^\d{4}-\d{1,2}-\d{1,2}/, '').match(/(\d{1,2})[:.](\d{2})/);
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d, tm ? Math.min(23, +tm[1]) : 12, tm ? Math.min(59, +tm[2]) : 0);
  if (Number.isNaN(dt.getTime()) || dt.getMonth() !== m - 1) return null;
  return dt.toISOString();
}
export function parseMoney(s: string): number | null {
  const v = s.replace(/[฿,\s]|บาท|THB/gi, '').replace(/^\((.*)\)$/, '-$1');
  if (!/^[-+]?\d+(\.\d+)?$/.test(v)) return null;
  const n = Number(v); return Number.isFinite(n) && n !== 0 ? n : null;
}
const typeOf = (s: string): TxType | null => /รายรับ|รับ|income|in\b|credit|เข้า/i.test(s) ? 'income' : /รายจ่าย|จ่าย|expense|out\b|debit|ออก/i.test(s) ? 'expense' : null;

export interface ImportRow {
  key: string; line: number; ok: boolean; problem?: string; dup: boolean;
  type: TxType; amount: number; occurred_at: string; note: string; catId: string | null; catText: string; ref: string;
}
const sig = (type: string, iso: string, amount: number, note: string) => `${type}|${iso.slice(0, 10)}|${amount.toFixed(2)}|${note.trim().toLowerCase()}`;
const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** แปลงตาราง CSV เป็นรายการที่จะนำเข้า พร้อมตรวจรายการซ้ำกับข้อมูลเดิมและซ้ำกันเองในไฟล์ */
export function buildRows(table: string[][], cols: Partial<Record<Col, number>>, d: AppData): ImportRow[] {
  const body = table.slice(1).slice(0, 2000);
  const anyNeg = cols.type === undefined && body.some((r) => (parseMoney(r[cols.amount ?? -1] ?? '') ?? 0) < 0);
  const seen = new Set(d.transactions.map((t) => sig(t.type, dayKey(t.occurred_at), Number(t.amount), t.note ?? '')));
  return body.map((r, i) => {
    const raw = parseMoney(r[cols.amount ?? -1] ?? '');
    const when = parseWhen(r[cols.date ?? -1] ?? '');
    const tt = cols.type !== undefined ? typeOf(r[cols.type] ?? '') : null;
    const type: TxType = tt ?? (anyNeg ? ((raw ?? 0) < 0 ? 'expense' : 'income') : 'expense');
    const amount = Math.abs(raw ?? 0);
    const note = (r[cols.note ?? -1] ?? '').slice(0, 200);
    const catText = r[cols.cat ?? -1] ?? '';
    const list = type === 'income' ? d.incomeCategories : d.expenseCategories;
    const cat = list.find((c) => c.name.trim().toLowerCase() === catText.trim().toLowerCase());
    const problem = !when ? 'อ่านวันที่ไม่ได้' : !raw ? 'อ่านจำนวนเงินไม่ได้' : undefined;
    const k = when ? sig(type, dayKey(when), amount, note) : `bad${i}`;
    const dup = !!when && seen.has(k);
    if (when) seen.add(k);
    return { key: `r${i}`, line: i + 2, ok: !problem, problem, dup, type, amount, occurred_at: when ?? '', note, catId: cat?.id ?? null, catText, ref: uuid() };
  });
}
