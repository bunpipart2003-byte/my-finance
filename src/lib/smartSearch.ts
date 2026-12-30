/** ค้นหาอัจฉริยะ: "อาหาร >200", "100-500", "รายรับ เดือนที่แล้ว", "กาแฟ สัปดาห์นี้", "ม.ค. ค่าเช่า" */
import type { AppData, Transaction } from './types';
import { catName } from './selectors';

const TH = '๐๑๒๓๔๕๖๗๘๙';
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export interface SmartQuery { test: (t: Transaction) => boolean; hasDate: boolean; chips: string[] }

export function parseSearch(raw: string, d: AppData, now = new Date()): SmartQuery {
  let s = raw.replace(/[๐-๙]/g, (x) => String(TH.indexOf(x))).trim().toLowerCase();
  const chips: string[] = [];
  const tests: ((t: Transaction) => boolean)[] = [];
  let hasDate = false;
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], ' '); } };
  const range = (a: Date, b: Date, label: string) => { hasDate = true; chips.push(label); tests.push((t) => { const x = new Date(t.occurred_at); return x >= a && x < b; }); };
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  take(/เมื่อวาน/, () => range(new Date(day0.getTime() - 864e5), day0, 'เมื่อวาน'));
  take(/วันนี้/, () => range(day0, new Date(day0.getTime() + 864e5), 'วันนี้'));
  take(/สัปดาห์นี้|อาทิตย์นี้/, () => { const a = new Date(day0); a.setDate(a.getDate() - ((a.getDay() + 6) % 7)); range(a, new Date(a.getTime() + 7 * 864e5), 'สัปดาห์นี้'); });
  take(/เดือนที่แล้ว|เดือนก่อน/, () => range(new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1), 'เดือนที่แล้ว'));
  take(/เดือนนี้/, () => range(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 1), 'เดือนนี้'));
  take(/ปีนี้/, () => range(new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear() + 1, 0, 1), 'ปีนี้'));
  for (let i = 0; i < 12; i++) {
    const re = new RegExp(`(${FULL[i]}|${MONTHS[i].replace(/\./g, '\\.')})`);
    take(re, () => { const y = i > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear(); range(new Date(y, i, 1), new Date(y, i + 1, 1), `${MONTHS[i]} ${y + 543}`); });
  }
  take(/รายรับ|เงินเข้า/, () => { chips.push('รายรับ'); tests.push((t) => t.type === 'income'); });
  take(/รายจ่าย|เงินออก/, () => { chips.push('รายจ่าย'); tests.push((t) => t.type === 'expense'); });
  const num = (x: string) => Number(x.replace(/,/g, ''));
  take(/(\d[\d,]*(?:\.\d+)?)\s*-\s*(\d[\d,]*(?:\.\d+)?)/, (m) => { const a = num(m[1]), b = num(m[2]); chips.push(`${a}-${b} บาท`); tests.push((t) => Number(t.amount) >= Math.min(a, b) && Number(t.amount) <= Math.max(a, b)); });
  take(/(>=|<=|>|<|มากกว่า|น้อยกว่า|เกิน|ไม่เกิน)\s*(\d[\d,]*(?:\.\d+)?)/, (m) => {
    const v = num(m[2]), op = m[1];
    const gt = op === '>' || op === 'มากกว่า' || op === 'เกิน', ge = op === '>=', lt = op === '<' || op === 'น้อยกว่า', le = op === '<=' || op === 'ไม่เกิน';
    chips.push(`${gt ? '>' : ge ? '≥' : lt ? '<' : '≤'} ${v}`);
    tests.push((t) => (gt ? Number(t.amount) > v : ge ? Number(t.amount) >= v : lt ? Number(t.amount) < v : le ? Number(t.amount) <= v : true));
  });
  const walletName = (t: Transaction) => d.wallets.find((w) => w.id === t.wallet_id)?.name ?? '';
  for (const w of s.split(/\s+/).filter(Boolean)) {
    const n = w.replace(/,/g, '');
    tests.push((t) => (t.note ?? '').toLowerCase().includes(w) || catName(d, t).toLowerCase().includes(w) || walletName(t).toLowerCase().includes(w) || (/^\d+(\.\d+)?$/.test(n) && String(Number(t.amount)).startsWith(n)));
  }
  return { test: (t) => tests.every((f) => f(t)), hasDate, chips };
}
