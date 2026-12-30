export const pad = (n: number) => String(n).padStart(2, '0');

export function money(n: number | string | null | undefined, opts: { sign?: boolean; hide?: boolean } = {}): string {
  if (opts.hide) return '••••••';
  const v = Number(n) || 0;
  const s = Math.abs(v).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  if (opts.sign) return (v < 0 ? '−' : v > 0 ? '+' : '') + s;
  return (v < 0 ? '−' : '') + s;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** อ่านตัวเลขจากช่องกรอก รองรับเครื่องหมายจุลภาค */
export function parseAmount(s: string): number {
  const n = Number(String(s).replace(/[,\s฿]/g, ''));
  return Number.isFinite(n) ? round2(n) : NaN;
}

export const toDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => toDateKey(new Date());
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** แปลง 'YYYY-MM-DD' เป็น Date เวลาท้องถิ่น (ไม่ใช่ UTC) */
export function fromDateKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** ค่าสำหรับ <input type="datetime-local"> */
export function toLocalInput(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return `${toDateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fmtDate = (d: string | Date, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  (typeof d === 'string' ? (d.length === 10 ? fromDateKey(d) : new Date(d)) : d).toLocaleDateString('th-TH', o);

export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });

export const fmtMonth = (m: string) => fromDateKey(m + '-01').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });

export function shiftMonth(m: string, k: number): string {
  const d = fromDateKey(m + '-01');
  d.setMonth(d.getMonth() + k);
  return monthKey(d);
}

export const daysInMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo, 0).getDate();
};

export const uuid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

export const clsx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
