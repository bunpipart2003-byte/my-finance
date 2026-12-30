/**
 * แยกข้อมูลสินเชื่อจากข้อความที่อ่านได้ (OCR หรือข้อความใน PDF)
 * หลักการ: ถ้าไม่เจอคำกำกับชัดเจน จะไม่ใส่ค่า และทำเครื่องหมายให้ผู้ใช้กรอกเอง ห้ามเดา
 */
export interface Line { text: string; conf: number } // conf 0-100 (ข้อความจาก PDF = 100)

export type FieldStatus = 'ok' | 'unclear' | 'missing';
export interface Field<T> { value: T | null; status: FieldStatus; source?: string }

export interface ScanFields {
  lender: Field<string>;
  principal: Field<number>;
  remaining: Field<number>;
  rate: Field<number>;
  term: Field<number>;
  installment: Field<number>;
  dueDay: Field<number>;
}

export interface ScheduleRow {
  no: number;
  due_date: string | null;
  cells: number[];        // ตัวเลขเงินในแถว ตามลำดับซ้ายไปขวา
  conf: number;
  raw: string;
}
export type ColKey = 'principal' | 'interest' | 'total' | 'balance' | 'skip';

const CONF_OK = 75;
const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';
export const normText = (s: string) =>
  s.replace(/\u0E4D\u0E32/g, '\u0E33').replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d))).replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[ \t]+/g, ' ').trim();

const MONEY_RE = /(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{2}|\d{4,}(?:\.\d{1,2})?)/;
const toNum = (s: string) => Number(s.replace(/,/g, ''));

function findAfter(lines: Line[], keys: RegExp, valueRe: RegExp, pick: (m: RegExpMatchArray) => number | null): Field<number> {
  for (let i = 0; i < lines.length; i++) {
    const t = normText(lines[i].text);
    const k = t.search(keys);
    if (k < 0) continue;
    // ค่าอยู่หลังคำกำกับในบรรทัดเดียวกัน หรือบรรทัดถัดไป
    for (const [txt, conf] of [[t.slice(k), lines[i].conf], [normText(lines[i + 1]?.text ?? ''), lines[i + 1]?.conf ?? 0]] as const) {
      const m = txt.match(valueRe);
      if (!m) continue;
      const v = pick(m);
      if (v === null || !Number.isFinite(v)) continue;
      return { value: v, status: conf >= CONF_OK ? 'ok' : 'unclear', source: txt.slice(0, 80) };
    }
    return { value: null, status: 'unclear', source: t.slice(0, 80) };
  }
  return { value: null, status: 'missing' };
}

/** บรรทัดหัวตารางหรือแถวในตารางผ่อน ไม่ใช้หาค่าสรุป กันหยิบตัวเลขของงวดมาผิดช่อง */
const isTableLine = (t: string) =>
  (/(เงินต้น|principal)/i.test(t) && /(ดอกเบี้ย|interest)/i.test(t)) || /^(?:งวด(?:ที่)?\s*)?\d{1,3}\s+\S*\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(t) || TH_DATE_LEAD.test(t);
const TH_DATE_LEAD = /^(?:งวด(?:ที่)?\s*)?\d{1,3}\s+\d{1,2}\s*(ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค)/;

export function extractFields(allLines: Line[]): ScanFields {
  const lines = allLines.filter((l) => !isTableLine(normText(l.text)));
  const money = (keys: RegExp) => findAfter(lines, keys, MONEY_RE, (m) => toNum(m[1]));
  // ผู้ให้สินเชื่อ: บรรทัดที่มีชื่อบริษัท/ธนาคาร
  let lender: Field<string> = { value: null, status: 'missing' };
  for (const l of lines) {
    const t = normText(l.text);
    const m = t.match(/((?:บริษัท|บมจ\.|บจก\.|ธนาคาร)[^\n]{2,60}?(?:จำกัด(?:\s*\(มหาชน\))?|$))|([A-Z][A-Za-z&.\- ]{2,40}(?:Bank|Leasing|Capital|Finance|Co\.,? ?Ltd\.?|Public Company Limited))/);
    if (m) { lender = { value: (m[1] || m[2]).trim().slice(0, 100), status: l.conf >= CONF_OK ? 'ok' : 'unclear', source: t.slice(0, 80) }; break; }
  }
  return {
    lender,
    principal: money(/ยอดเงินกู้|วงเงินกู้|วงเงินสินเชื่อ|ยอดสินเชื่อ|ยอดจัด(?:ไฟแนนซ์)?|จำนวนเงินกู้|เงินต้น(?!คงเหลือ)|Loan Amount|Principal/i),
    remaining: money(/ยอดหนี้คงเหลือ|เงินต้นคงเหลือ|ยอดคงเหลือ|Outstanding|Remaining Balance/i),
    rate: findAfter(lines, /อัตราดอกเบี้ย|ดอกเบี้ย(?:ต่อปี)?|Interest Rate/i, /(\d{1,2}(?:\.\d{1,4})?)\s*%/, (m) => { const v = Number(m[1]); return v >= 0 && v <= 100 ? v : null; }),
    term: findAfter(lines, /จำนวนงวด|ระยะเวลา(?:ผ่อน|กู้)?|ผ่อน\s*\d+\s*งวด|Term|Installments/i, /(\d{1,3})\s*(?:งวด|เดือน|months?|installments?)/i, (m) => { const v = Number(m[1]); return v >= 1 && v <= 600 ? v : null; }),
    installment: money(/ค่างวด|งวดละ|ผ่อน(?:ชำระ)?(?:เดือน)?ละ|ยอดผ่อน(?:ต่อเดือน)?|Monthly (?:Installment|Payment)|Installment Amount/i),
    dueDay: findAfter(lines, /ชำระ(?:ทุก)?(?:วันที่)|ครบกำหนด(?:ชำระ)?(?:ทุก)?วันที่|กำหนดชำระทุกวันที่|Due (?:Date|Day)/i, /(?:วันที่|day)?\s*(\d{1,2})(?!\d|[/.-]\d)/i, (m) => { const v = Number(m[1]); return v >= 1 && v <= 31 ? v : null; }),
  };
}

// ---------- ตารางผ่อน ----------
const DATE_RE = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/;
const TH_MONTH: Record<string, number> = { 'ม.ค': 1, 'ก.พ': 2, 'มี.ค': 3, 'เม.ย': 4, 'พ.ค': 5, 'มิ.ย': 6, 'ก.ค': 7, 'ส.ค': 8, 'ก.ย': 9, 'ต.ค': 10, 'พ.ย': 11, 'ธ.ค': 12 };
const TH_DATE_RE = /(\d{1,2})\s*(ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค)\.?\s*(\d{2,4})/;

/** แปลงวันที่ในเอกสาร (รองรับปี พ.ศ.) เป็น YYYY-MM-DD ถ้าไม่ชัวร์คืน null */
export function parseDocDate(s: string): string | null {
  let d: number, m: number, y: number;
  const a = s.match(DATE_RE), b = s.match(TH_DATE_RE);
  if (a) { d = +a[1]; m = +a[2]; y = +a[3]; }
  else if (b) { d = +b[1]; m = TH_MONTH[b[2]]; y = +b[3]; }
  else return null;
  if (y < 100) y += y >= 40 ? 2500 : 2000; // 2 หลัก: 67 = 2567, 26 = 2026
  if (y > 2400) y -= 543;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function extractSchedule(lines: Line[]): { rows: ScheduleRow[]; cols: ColKey[]; headerFound: boolean } {
  const rows: ScheduleRow[] = [];
  let header: string | null = null;
  for (const l of lines) {
    const t = normText(l.text);
    if (!header && /(เงินต้น|principal)/i.test(t) && /(ดอกเบี้ย|interest)/i.test(t)) header = t;
    const dm = t.match(DATE_RE) ?? t.match(TH_DATE_RE);
    const lead = t.match(/^(?:งวด(?:ที่)?\s*)?(\d{1,3})\b/);
    if (!lead || !dm) continue;
    const no = Number(lead[1]);
    if (no < 1 || no > 600) continue;
    const afterDate = t.slice((dm.index ?? 0) + dm[0].length);
    const cells = [...afterDate.matchAll(/\d{1,3}(?:,\d{3})*(?:\.\d{1,2})|\d+(?:\.\d{1,2})/g)].map((x) => toNum(x[0]));
    if (cells.length < 2) continue;
    rows.push({ no, due_date: parseDocDate(dm[0]), cells, conf: l.conf, raw: t });
  }
  // ลำดับคอลัมน์ตามหัวตาราง ถ้าไม่เจอหัวตาราง ให้ผู้ใช้เลือกเอง
  const width = Math.max(0, ...rows.map((r) => r.cells.length));
  let cols: ColKey[] = Array(width).fill('skip');
  if (header) {
    const pos: [ColKey, number][] = ([
      ['principal', header.search(/เงินต้น|principal/i)],
      ['interest', header.search(/ดอกเบี้ย|interest/i)],
      ['total', header.search(/ค่างวด|ยอดชำระ|รวม|งวดละ|installment|payment|total/i)],
      ['balance', header.search(/คงเหลือ|balance|outstanding/i)],
    ] as [ColKey, number][]).filter(([, p]) => p >= 0).sort((a, b) => a[1] - b[1]);
    if (pos.length === width) cols = pos.map(([k]) => k);
  }
  return { rows, cols, headerFound: !!header && cols.every((c) => c !== 'skip') && width > 0 };
}

/** แถวที่ตัวเลขขัดกันเอง (เงินต้น + ดอกเบี้ย ไม่เท่ากับยอดรวม) */
export function rowProblem(r: { principal: number | null; interest: number | null; total: number | null }): string | null {
  if (r.principal !== null && r.interest !== null && r.total !== null && Math.abs(r.principal + r.interest - r.total) > 1)
    return 'เงินต้น + ดอกเบี้ย ไม่เท่ากับยอดรวม';
  return null;
}
